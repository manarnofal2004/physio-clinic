import { Box, Stack, Typography } from "@mui/material";
import { Clock, PhoneCall, Repeat } from "lucide-react";
import { useTranslation } from "react-i18next";

const STEPS = [
  { key: "call", Icon: PhoneCall },
  { key: "session", Icon: Clock },
  { key: "change", Icon: Repeat },
] as const;

// Under the booking form: what happens after the request is sent, so the visitor knows
// what to expect. Quiet lines with honey icons, not boxes.
export const NextSteps = () => {
  const { t } = useTranslation();

  return (
    <Box sx={{ pt: 3, mt: 1, borderTop: 1, borderColor: "divider", width: "100%" }}>
      <Typography component="h3" sx={{ fontWeight: 600, color: "primary.dark", mb: 1.5 }}>
        {t("booking.next.title")}
      </Typography>
      <Stack component="ul" spacing={1.75} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {STEPS.map(({ key, Icon }) => (
          <Stack key={key} component="li" direction="row" spacing={1.5}>
            <Box sx={{ color: "warning.dark", pt: 0.25, display: "flex" }}>
              <Icon size={20} aria-hidden />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>{t(`booking.next.${key}`)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t(`booking.next.${key}Text`)}
              </Typography>
            </Box>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
};
