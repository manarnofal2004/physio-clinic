import { describe, expect, it } from "vitest";
import { WORK_DAYS } from "../src/constants.js";
import { Notification } from "../src/models/notification.model.js";
import { Patient } from "../src/models/patient.model.js";
import { Reservation } from "../src/models/reservation.model.js";
import { Therapist } from "../src/models/therapist.model.js";
import { clinicToday } from "../src/services/schedule.service.js";
import { addDays, weekdayOf, zonedTime } from "../src/utils/time.js";
import { api, bearer, createUser } from "./helpers.js";

// A Sunday-to-Thursday clinic day at least two days ahead, at 10:00 clinic time.
function futureSlot(): Date {
  let day = addDays(clinicToday(new Date()), 2);
  while (weekdayOf(day) > 4) day = addDays(day, 1);
  return zonedTime(day, "10:00", "Asia/Hebron");
}

function therapist() {
  return Therapist.create({
    fullName: "Dr. Notify",
    schedule: WORK_DAYS.map((day) => ({ day, start: "08:00", end: "19:00" })),
  });
}

const patientBody = {
  fullName: "Rami Haddad",
  phone: "0599111222",
  age: 40,
  gender: "male" as const,
  condition: "Knee pain",
};

describe("notifications", () => {
  it("tells the admins about a booking from the website, newest first", async () => {
    const admin = await createUser();
    await therapist();
    const scheduledAt = futureSlot();

    const booked = await api
      .post("/api/public/reservations")
      .send({ fullName: "Sara Odeh", phone: "0597001122", age: 28, scheduledAt });
    expect(booked.status).toBe(201);

    const count = await api.get("/api/notifications/unread-count").set(bearer(admin.token));
    expect(count.body.data).toEqual({ count: 1 });

    const list = await api.get("/api/notifications").set(bearer(admin.token));
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({
      type: "reservation_new",
      targetId: booked.body.data.id,
      name: "Sara Odeh",
      at: scheduledAt.toISOString(),
      read: false,
    });
  });

  it("does not tell an admin about what they did themselves", async () => {
    const admin = await createUser();
    const other = await createUser();

    const created = await api.post("/api/patients").set(bearer(admin.token)).send(patientBody);
    expect(created.status).toBe(201);

    const own = await api.get("/api/notifications").set(bearer(admin.token));
    expect(own.body.data).toEqual([]);

    const theirs = await api.get("/api/notifications").set(bearer(other.token));
    expect(theirs.body.data).toHaveLength(1);
    expect(theirs.body.data[0]).toMatchObject({ type: "patient_new", name: "Rami Haddad" });
  });

  it("records cancellations and new reports, and filters by type", async () => {
    const admin = await createUser();
    const staff = await createUser();
    const th = await therapist();
    const reservation = await Reservation.create({
      fullName: "Huda Saleh",
      phone: "0598100101",
      age: 41,
      scheduledAt: futureSlot(),
      status: "accepted",
      therapistId: th._id,
    });
    const patient = await Patient.create(patientBody);

    const cancel = await api
      .put(`/api/reservations/${reservation.id}`)
      .set(bearer(staff.token))
      .send({ status: "cancelled" });
    expect(cancel.status).toBe(200);

    const report = await api.post("/api/reports").set(bearer(staff.token)).send({
      patientId: patient.id,
      therapistId: th.id,
      date: new Date().toISOString(),
      diagnosis: "Patellar tendinitis",
      treatmentPlan: "Exercises",
      progress: "stable",
    });
    expect(report.status).toBe(201);

    const all = await api.get("/api/notifications").set(bearer(admin.token));
    expect(all.body.data.map((n: { type: string }) => n.type)).toEqual([
      "report_new",
      "reservation_cancelled",
    ]);

    const cancelled = await api
      .get("/api/notifications?types=reservation_new,reservation_cancelled")
      .set(bearer(admin.token));
    expect(cancelled.body.data).toHaveLength(1);
    expect(cancelled.body.data[0]).toMatchObject({ name: "Huda Saleh" });

    const bad = await api.get("/api/notifications?types=nonsense").set(bearer(admin.token));
    expect(bad.status).toBe(400);
  });

  it("marks one or all as read, for this admin only", async () => {
    const admin = await createUser();
    const other = await createUser();
    await Patient.create(patientBody);
    const ids = await Promise.all(
      ["A", "B"].map(async (name) => {
        const n = await Notification.create({
          type: "patient_new",
          targetId: (await Patient.create({ ...patientBody, fullName: name }))._id,
          name,
        });
        return n.id as string;
      }),
    );

    const one = await api.post(`/api/notifications/${ids[0]}/read`).set(bearer(admin.token));
    expect(one.body.data.read).toBe(true);
    const unread = await api.get("/api/notifications?unread=true").set(bearer(admin.token));
    expect(unread.body.data.map((n: { name: string }) => n.name)).toEqual(["B"]);

    const all = await api.post("/api/notifications/read-all").set(bearer(admin.token));
    expect(all.body.data).toEqual({ marked: 1 });
    const count = await api.get("/api/notifications/unread-count").set(bearer(admin.token));
    expect(count.body.data.count).toBe(0);

    // The other admin still has both to read.
    const theirs = await api.get("/api/notifications/unread-count").set(bearer(other.token));
    expect(theirs.body.data.count).toBe(2);
  });

  it("is for admins only", async () => {
    const th = await therapist();
    const therapistUser = await createUser({ role: "therapist", therapistId: th._id });
    const res = await api.get("/api/notifications").set(bearer(therapistUser.token));
    expect(res.status).toBe(403);
    const guest = await api.get("/api/notifications/unread-count");
    expect(guest.status).toBe(401);
  });
});
