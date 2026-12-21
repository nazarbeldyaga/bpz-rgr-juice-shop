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
import * as security from "../../lib/insecurity"

let app: Express
let aliceToken: string
let adminToken: string
let bobBasket: number
let aliceBasket: number

const json = { "content-type": "application/json" }

before(async () => {
  app = (await createTestApp()).app
  await register(app, { email: "alice-rgr@test.local", password: "Alice-Pass-123" })
  await register(app, { email: "bob-rgr@test.local", password: "Bob-Pass-123" })
  const a = await login(app, { email: "alice-rgr@test.local", password: "Alice-Pass-123" })
  const b = await login(app, { email: "bob-rgr@test.local", password: "Bob-Pass-123" })
  adminToken = security.authorize({ data: { id: 1, email: "admin@juice-sh.op", role: "admin" } })
  aliceToken = a.token; aliceBasket = a.bid; bobBasket = b.bid
}, { timeout: 60000 })

void describe("виправлення РГР", () => {
  void it("T-01: вхід з sql-ін'єкцією відхиляється", async () => {
    const res = await request(app).post("/rest/user/login").set(json)
      .send({ email: "' OR true--", password: "x" })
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

  void it("T-07: підроблений хеш у токені не допомагає", async () => {
    const id = security.decode(aliceToken).data.id
    const fake = security.authorize({ data: { id, email: "alice-rgr@test.local", password: security.hash("fake") } })
    const res = await request(app).get("/rest/user/change-password?current=fake&new=New-Pass-999&repeat=New-Pass-999")
      .set({ Authorization: "Bearer " + fake })
    assert.equal(res.status, 401)
  })

  void it("T-20: зміна товару без входу відхилена", async () => {
    const res = await request(app).put("/api/Products/1").set(json).send({ name: "test" })
    assert.notEqual(res.status, 200)
  })

  void it("T-20: покупець не може змінити товар, а адмін може", async () => {
    const buyer = await request(app).put("/api/Products/1").set({ Authorization: "Bearer " + aliceToken, ...json }).send({ price: 1 })
    assert.equal(buyer.status, 403)
    const admin = await request(app).put("/api/Products/1").set({ Authorization: "Bearer " + adminToken, ...json }).send({ price: 1 })
    assert.equal(admin.status, 200)
  })

  void it("T-21: звичайний покупець не отримує список користувачів", async () => {
    const auth = { Authorization: "Bearer " + aliceToken, ...json }
    const res = await request(app).get("/api/Users").set(auth)
    assert.ok(res.status === 401 || res.status === 403, "очікувався 401 або 403, отримано " + res.status)
  })

  void it("T-21: authentication-details віддається тільки адміну", async () => {
    const buyer = await request(app).get("/rest/user/authentication-details").set({ Authorization: "Bearer " + aliceToken })
    assert.equal(buyer.status, 403)
    const admin = await request(app).get("/rest/user/authentication-details").set({ Authorization: "Bearer " + adminToken })
    assert.equal(admin.status, 200)
  })

  void it("T-21: покупець не може дивитись користувачів за номером", async () => {
    const buyer = await request(app).get("/api/Users/1").set({ Authorization: "Bearer " + aliceToken })
    assert.equal(buyer.status, 403)
    const admin = await request(app).get("/api/Users/1").set({ Authorization: "Bearer " + adminToken })
    assert.equal(admin.status, 200)
  })
})
