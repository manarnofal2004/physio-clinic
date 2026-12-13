import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import type { ChangePasswordRequest } from "@shared/api-types";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/apiError";

export const ChangePasswordDialog = ({
  onClose,
  onChanged,
}: {
  onClose: () => void;
  onChanged: () => void;
}) => {
  const { t } = useTranslation();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72) {
      setError(t("changePassword.length"));
      return;
    }
    if (newPassword === currentPassword) {
      setError(t("changePassword.different"));
      return;
    }
    if (newPassword !== form.get("confirmPassword")) {
      setError(t("changePassword.mismatch"));
      return;
    }
    setError("");
    setSaving(true);
    try {
      const request: ChangePasswordRequest = { currentPassword, newPassword };
      await apiClient.post("/auth/change-password", request);
    } catch (cause) {
      const code = cause instanceof ApiError ? cause.code : null;
      setError(
        code === "INVALID_CREDENTIALS"
          ? t("changePassword.incorrect")
          : code === "TOO_MANY_REQUESTS"
            ? t("changePassword.rateLimited")
            : t("changePassword.failed"),
      );
      setSaving(false);
      return;
    }
    onChanged();
  };

  return (
    <Dialog
      open
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="change-password-title"
    >
      <form onSubmit={submit}>
        <DialogTitle id="change-password-title">{t("changePassword.title")}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              autoFocus
              required
              disabled={saving}
              type="password"
              name="currentPassword"
              autoComplete="current-password"
              label={t("changePassword.current")}
              slotProps={{ htmlInput: { maxLength: 128 } }}
            />
            <TextField
              required
              disabled={saving}
              type="password"
              name="newPassword"
              autoComplete="new-password"
              label={t("changePassword.next")}
            />
            <TextField
              required
              disabled={saving}
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              label={t("changePassword.confirm")}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={saving} onClick={onClose}>
            {t("changePassword.cancel")}
          </Button>
          <Button type="submit" variant="contained" loading={saving}>
            {t("changePassword.save")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
