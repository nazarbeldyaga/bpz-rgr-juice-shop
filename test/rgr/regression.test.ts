/*
 * регресійні тести до виправлень РГР.
 * перевіряють правильну поведінку, тому на вразливому коді падають,
 * а після виправлень проходять.
 */
import { describe, it, before } from "node:test"
import assert from "node:assert/strict"
import request from "supertest"
import type { Express } from "express"
import { createTestApp } from "../api/helpers/setup"
import { login, register } from "../api/helpers/auth"

let app: Express
let aliceToken: string
let bobBasket: number
let aliceBasket: number

const json = { "content-type": "application/json" }

before(async () => {
  app = (await createTestApp()).app
  await register(app, { email: "alice-rgr@test.local", password: "Alice-Pass-123" })
  await register(app, { email: "bob-rgr@test.local", password: "Bob-Pass-123" })
  const a = await login(app, { email: "alice-rgr@test.local", password: "Alice-Pass-123" })
  const b = await login(app, { email: "bob-rgr@test.local", password: "Bob-Pass-123" })
  aliceToken = a.token; aliceBasket = a.bid; bobBasket = b.bid
}, { timeout: 60000 })

void describe("виправлення РГР", () => {
  void it("T-01: вхід з sql-ін\u0027єкцією відхиляється", async () => {
    const res = await request(app).post("/rest/user/login").set(json)
      .send({ email: "\u0027 OR true--", password: "x" })
    assert.equal(res.status, 401)
  })

  void it("T-02: реєстрація не дає роль admin", async () => {
    const res = await request(app).post("/api/Users").set(json)
      .send({ email: "evil-rgr@test.local", password: "Evil-Pass-123", passwordRepeat: "Evil-Pass-123", role: "admin" })
    assert.notEqual(res.body.data?.role, "admin")
  })

  void it("T-05: чужий кошик недоступний, свій доступний", async () => {
    const auth = { Authorization: "Bearer " + aliceToken, ...json }
    const other = await request(app).get("/rest/basket/" + bobBasket).set(auth)
    assert.notEqual(other.status, 200)
    const own = await request(app).get("/rest/basket/" + aliceBasket).set(auth)
    assert.equal(own.status, 200)
  })

  void it("T-07: зміну пароля без поточного відхилено", async () => {
    const auth = { Authorization: "Bearer " + aliceToken, ...json }
    const res = await request(app).get("/rest/user/change-password?new=New-Pass-999&repeat=New-Pass-999").set(auth)
    assert.equal(res.status, 401)
  })

  void it("T-20: зміна товару без входу відхилена", async () => {
    const res = await request(app).put("/api/Products/1").set(json).send({ name: "test" })
    assert.notEqual(res.status, 200)
  })

  void it("T-21: звичайний покупець не отримує список користувачів", async () => {
    const auth = { Authorization: "Bearer " + aliceToken, ...json }
    const res = await request(app).get("/api/Users").set(auth)
    assert.ok(res.status === 401 || res.status === 403, "очікувався 401 або 403, отримано " + res.status)
  })
})
