import type { RequestHandler, Response } from "express";
import type { PatientStatus } from "../constants.js";
import { currentUser } from "../middleware/auth.js";
import { Patient, type PatientDocument } from "../models/patient.model.js";
import { addPatientToScope } from "../services/access.service.js";
import { notify } from "../services/notifications.service.js";
import {
  buildPatientListFilter,
  findPatientInScope,
  patientIdsWithAccount,
  toPatientDto,
} from "../services/patients.service.js";
import { sendCsv, toCsv } from "../utils/csv.js";
import { exportDay, sendXlsx, toXlsx } from "../utils/xlsx.js";
import { buildPaginationMeta, getSkip } from "../utils/pagination.js";
import { sendSuccess } from "../utils/response.js";
import type { ListPatientsQuery, PatientBody } from "../validators/patients.validators.js";

const EXPORT_LIMIT = 10_000;

export const listPatients: RequestHandler = async (req, res) => {
  const query = req.query as unknown as ListPatientsQuery;
  const filter = buildPatientListFilter(currentUser(req), query);

  const [patients, total] = await Promise.all([
    Patient.find(filter).sort(query.sort).skip(getSkip(query.page, query.limit)).limit(query.limit),
    Patient.countDocuments(filter),
  ]);
  const withAccount = await patientIdsWithAccount(patients);
  sendSuccess(
    res,
    patients.map((p) => toPatientDto(p, withAccount.has(p.id as string))),
    { meta: buildPaginationMeta(query.page, query.limit, total) },
  );
};

// Same search, filters and sort as the list, but every matching row and no paging.
export const exportPatients: RequestHandler = async (req, res) => {
  const query = req.query as unknown as ListPatientsQuery;
  const filter = buildPatientListFilter(currentUser(req), query);
  const patients = await Patient.find(filter).sort(query.sort).limit(EXPORT_LIMIT);

  const csv = toCsv(patients, [
    { header: "Full name", value: (p) => p.fullName },
    { header: "Phone", value: (p) => p.phone, keepAsText: true },
    { header: "Age", value: (p) => p.age },
    { header: "Gender", value: (p) => p.gender },
    { header: "Condition", value: (p) => p.condition },
    { header: "Status", value: (p) => p.status },
    { header: "Last visit", value: (p) => p.lastVisit },
    { header: "Address", value: (p) => p.address },
    { header: "Notes", value: (p) => p.notes },
    { header: "Created", value: (p) => p.createdAt },
  ]);
  const today = new Date().toISOString().slice(0, 10);
  sendCsv(res, `patients-${today}.csv`, csv);
};

// The same rows as a styled Excel file, with the words the site uses.
export const exportPatientsXlsx: RequestHandler = async (req, res) => {
  const query = req.query as unknown as ListPatientsQuery;
  const filter = buildPatientListFilter(currentUser(req), query);
  const patients = await Patient.find(filter).sort(query.sort).limit(EXPORT_LIMIT);

  const file = await toXlsx({
    title: "Patients",
    subtitle: `${patients.length} ${patients.length === 1 ? "patient" : "patients"}, exported ${exportDay()}`,
    rows: patients,
    columns: [
      { header: "Full name", width: 24, value: (p) => p.fullName },
      { header: "Phone", width: 16, value: (p) => p.phone },
      { header: "Age", width: 9, value: (p) => p.age },
      { header: "Gender", width: 12, value: (p) => (p.gender === "male" ? "Male" : "Female") },
      { header: "Condition", width: 26, value: (p) => p.condition, wrap: true },
      {
        header: "Status",
        width: 14,
        value: (p) => (p.status === "active" ? "In treatment" : "Completed"),
        tone: (p) => (p.status === "completed" ? "accent" : "good"),
      },
      { header: "Last visit", width: 14, value: (p) => p.lastVisit },
      { header: "Address", width: 16, value: (p) => p.address },
      { header: "Notes", width: 36, value: (p) => p.notes, wrap: true },
      { header: "Added", width: 14, value: (p) => p.createdAt },
    ],
  });
  sendXlsx(res, `patients-${new Date().toISOString().slice(0, 10)}.xlsx`, file);
};

export const createPatient: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const patient = await Patient.create(req.body as PatientBody);
  await addPatientToScope(user, patient._id);
  await notify("patient_new", { targetId: patient._id, name: patient.fullName, actor: user });
  sendSuccess(res, toPatientDto(patient, false), { status: 201 });
};

async function sendPatient(res: Response, patient: PatientDocument) {
  const withAccount = await patientIdsWithAccount([patient]);
  sendSuccess(res, toPatientDto(patient, withAccount.has(patient.id as string)));
}

export const getPatient: RequestHandler = async (req, res) => {
  await sendPatient(res, await findPatientInScope(currentUser(req), req.params.id as string));
};

export const updatePatient: RequestHandler = async (req, res) => {
  const patient = await findPatientInScope(currentUser(req), req.params.id as string);
  patient.set(req.body as PatientBody);
  await sendPatient(res, await patient.save());
};

export const updatePatientStatus: RequestHandler = async (req, res) => {
  const patient = await findPatientInScope(currentUser(req), req.params.id as string);
  patient.status = (req.body as { status: PatientStatus }).status;
  await sendPatient(res, await patient.save());
};

// Admin only (checked by the route), so the scope filter lets hidden patients through.
export const hidePatient: RequestHandler = async (req, res) => {
  const patient = await findPatientInScope(currentUser(req), req.params.id as string);
  patient.isHidden = (req.body as { isHidden: boolean }).isHidden;
  await sendPatient(res, await patient.save());
};
