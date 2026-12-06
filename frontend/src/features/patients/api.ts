import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import type {
  ApiPaginated,
  ApiSuccess,
  Patient,
  PatientInput,
  PatientStatus,
} from "@shared/api-types";
import type { ExportFormat } from "@/components/data/ExportMenu";
import { apiClient } from "@/lib/api/client";

const PATIENTS_KEY = ["patients"];

export interface PatientsFilter {
  page: number; // one-based
  limit: number;
  search: string;
  status: PatientStatus | "";
  hidden: boolean; // admin only: list the hidden patients instead
  sort: string; // "fullName", "-lastVisit", ... ("-" means newest or largest first)
}

// Only the filters that are set, as the API's query params.
const params = (f: Omit<PatientsFilter, "page" | "limit">) => ({
  sort: f.sort,
  ...(f.search && { search: f.search }),
  ...(f.status && { status: f.status }),
  ...(f.hidden && { hidden: true }),
});

// One page of patients. The old page stays on screen while the next one loads.
export const usePatients = (filter: PatientsFilter) =>
  useQuery({
    queryKey: [...PATIENTS_KEY, "list", filter],
    queryFn: async () =>
      (
        await apiClient.get<ApiPaginated<Patient>>("/patients", {
          params: { page: filter.page, limit: filter.limit, ...params(filter) },
        })
      ).data,
    placeholderData: keepPreviousData,
  });

export const usePatient = (id: string) =>
  useQuery({
    queryKey: [...PATIENTS_KEY, "one", id],
    queryFn: async () => (await apiClient.get<ApiSuccess<Patient>>(`/patients/${id}`)).data.data,
  });

// The phone as dialled inside the country: spaces and dashes removed, and a leading
// +970, +972, 00970 or 00972 written as 0. "+970 59-912-3456" and "059 912 3456"
// both become "0599123456".
const localPhone = (phone: string) => phone.replace(/[\s-]/g, "").replace(/^(\+|00)97[02]0?/, "0");

// Patients with this phone. Their phones are saved as typed ("059-912 3456"), and the
// server's search only finds the text as it is, so this asks for the last four digits
// and keeps only the exact matches.
export const usePatientsByPhone = (phone: string, enabled: boolean) => {
  const wanted = localPhone(phone);
  return useQuery({
    queryKey: [...PATIENTS_KEY, "byPhone", wanted],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiPaginated<Patient>>("/patients", {
        params: { search: wanted.slice(-4), limit: 100 },
      });
      return data.data.filter((patient) => localPhone(patient.phone) === wanted);
    },
    enabled,
  });
};

// Create, edit, change status or hide. Afterwards the patients load again, and so do
// the reports and the dashboard, because a hidden patient disappears from both.
export const usePatientMutations = () => {
  const queryClient = useQueryClient();
  const onSettled = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: PATIENTS_KEY }),
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  return {
    create: useMutation({
      mutationFn: async (input: PatientInput) =>
        (await apiClient.post<ApiSuccess<Patient>>("/patients", input)).data.data,
      onSettled,
    }),
    update: useMutation({
      mutationFn: async ({ id, input }: { id: string; input: PatientInput }) =>
        (await apiClient.put<ApiSuccess<Patient>>(`/patients/${id}`, input)).data.data,
      onSettled,
    }),
    setStatus: useMutation({
      mutationFn: async ({ id, status }: { id: string; status: PatientStatus }) =>
        (await apiClient.patch<ApiSuccess<Patient>>(`/patients/${id}/status`, { status })).data
          .data,
      onSettled,
    }),
    setHidden: useMutation({
      mutationFn: async ({ id, isHidden }: { id: string; isHidden: boolean }) =>
        (await apiClient.patch<ApiSuccess<Patient>>(`/patients/${id}/hide`, { isHidden })).data
          .data,
      onSettled,
    }),
  };
};

// The CSV needs the login token, so it is fetched as data and saved through a
// temporary link instead of a plain <a href>.
export const downloadPatients = async (
  filter: Omit<PatientsFilter, "page" | "limit">,
  format: ExportFormat = "csv",
) => {
  const { data } = await apiClient.get<Blob>(
    format === "xlsx" ? "/patients/export/xlsx" : "/patients/export",
    {
      params: params(filter),
      responseType: "blob",
    },
  );
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `patients-${dayjs().format("YYYY-MM-DD")}.${format}`;
  link.click();
  URL.revokeObjectURL(url);
};
