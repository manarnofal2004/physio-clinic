import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useController, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { FormTextField } from "@/components/form/FormTextField";
import type { Translation } from "@/i18n/locales/en";
import { useAuth } from "@/features/auth/useAuth";
import { useMyPatient } from "@/features/portal/api";
import { ApiError } from "@/lib/api/apiError";
import { calendarDayName } from "@/lib/dates";
import { AppointmentCard } from "./AppointmentCard";
import { createBookingSchema, type BookingValues } from "./bookingSchema";
import { DayPicker } from "./DayPicker";
import { useAvailability, useCreateReservation, useDateOptions } from "./hooks";
import { onPickSlot } from "./pickSlot";
import { TimePicker } from "./TimePicker";

type BookingError = keyof Translation["booking"]["errors"];

const EMPTY_FORM: BookingValues = {
  fullName: "",
  phone: "",
  age: "",
  date: "",
  scheduledAt: "",
  notes: "",
};

// Which text to show for an error from the booking request.
const bookingErrorFor = (error: unknown): BookingError => {
  const code = error instanceof ApiError ? error.code : null;
  switch (code) {
    case "SLOT_UNAVAILABLE":
      return "slotTaken";
    case "PENDING_LIMIT_REACHED":
      return "pendingLimit";
    case "TOO_MANY_REQUESTS":
      return "tooManyRequests";
    case "VALIDATION_ERROR":
      return "checkDetails";
    case "NETWORK_ERROR":
      return "network";
    default:
      return "unexpected";
  }
};

export const BookingForm = () => {
  const { t, i18n } = useTranslation();
  const [bookingError, setBookingError] = useState<BookingError | null>(null);
  const [booked, setBooked] = useState<{ name: string; date: string; time: string } | null>(null);

  const schema = useMemo(() => createBookingSchema(t), [t]);
  const {
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    trigger,
    formState: { isSubmitted, isSubmitting },
  } = useForm<BookingValues>({ resolver: zodResolver(schema), defaultValues: EMPTY_FORM });

  // A logged-in patient starts with their own name, phone and age, so they don't type
  // them again. Visitors and staff start with an empty form.
  const { user } = useAuth();
  const me = useMyPatient(user?.role === "patient");
  const startValues = (): BookingValues =>
    me.data
      ? {
          ...EMPTY_FORM,
          fullName: me.data.fullName,
          phone: me.data.phone,
          age: String(me.data.age),
        }
      : EMPTY_FORM;

  // Fills the details in once the record arrives, but never over what was typed already.
  useEffect(() => {
    if (!me.data) return;
    if (!getValues("fullName")) setValue("fullName", me.data.fullName);
    if (!getValues("phone")) setValue("phone", me.data.phone);
    if (!getValues("age")) setValue("age", String(me.data.age));
  }, [me.data, getValues, setValue]);

  const date = useWatch({ control, name: "date" });
  const fullName = useWatch({ control, name: "fullName" });
  // The day and time are picked with bubbles instead of typed, so they are wired here.
  const dateField = useController({ name: "date", control });
  const timeField = useController({ name: "scheduledAt", control });
  const dateOptions = useDateOptions();
  const availability = useAvailability(date);
  const createMutation = useCreateReservation();
  const slots = availability.data?.slots ?? [];
  const chosenTime = slots.find((slot) => slot.scheduledAt === timeField.field.value)?.time ?? "";

  // A free time picked on the "today" page above fills in the day and the time here.
  useEffect(
    () =>
      onPickSlot(({ date: day, scheduledAt }) => {
        setBooked(null);
        setBookingError(null);
        setValue("date", day);
        setValue("scheduledAt", scheduledAt, { shouldValidate: isSubmitted });
      }),
    [setValue, isSubmitted],
  );

  // When the form opens (and after "book another"), the first open day is chosen so its
  // free times show at once. If that day has nothing left (late in the evening), the
  // next open day is chosen instead, once.
  const days = dateOptions.data;
  const autoDay = useRef<string | null>(null);
  const freeCount = availability.data?.slots.length;
  useEffect(() => {
    if (!days?.length || booked) return;
    // Once the chosen day has shown free times, the choice is the visitor's: the
    // minute refresh must not move the form to another day while they fill it in.
    if (date && date === autoDay.current && freeCount) {
      autoDay.current = "";
      return;
    }
    if (!date && autoDay.current === null) {
      autoDay.current = days[0] ?? null;
      setValue("date", days[0] ?? "");
    } else if (date && date === autoDay.current && date === days[0] && freeCount === 0 && days[1]) {
      autoDay.current = days[1];
      setValue("date", days[1]);
    }
  }, [days, date, booked, freeCount, setValue]);
  // "Book another session" starts over, so the first day is chosen again.
  useEffect(() => {
    if (booked) autoDay.current = null;
  }, [booked]);

  // Field messages are made when the form validates, so redo them when the language changes.
  useEffect(() => {
    if (isSubmitted) void trigger();
  }, [i18n.language, isSubmitted, trigger]);

  const onSubmit = async (values: BookingValues) => {
    setBookingError(null);
    const time = slots.find((slot) => slot.scheduledAt === values.scheduledAt)?.time ?? "";
    try {
      await createMutation.mutateAsync({
        fullName: values.fullName,
        phone: values.phone,
        age: Number(values.age),
        scheduledAt: values.scheduledAt,
        ...(values.notes && { notes: values.notes }),
      });
      setBooked({ name: values.fullName, date: values.date, time });
    } catch (error) {
      const code = bookingErrorFor(error);
      setBookingError(code);
      // The chosen time is gone; the list is reloading, so the visitor picks again from it.
      if (code === "slotTaken") setValue("scheduledAt", "");
    }
  };

  // The form (or the thank-you after sending) beside the appointment card.
  const withCard = (content: ReactNode) => (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.25fr) minmax(0, 1fr)" },
        gap: { xs: 4, md: 8 },
        // The form starts right under the section intro; centring it beside the tall
        // card left an empty band above it.
        alignItems: "start",
      }}
    >
      {content}
      {/* Wide screens: the card starts up by the section title, so it can be tall. */}
      <Box sx={{ alignSelf: "start", mt: { md: "-110px" } }}>
        <AppointmentCard
          name={booked ? booked.name : fullName}
          day={
            booked
              ? calendarDayName(booked.date, i18n.language)
              : date
                ? calendarDayName(date, i18n.language)
                : ""
          }
          time={booked ? booked.time : chosenTime}
          sent={Boolean(booked)}
        />
      </Box>
    </Box>
  );

  if (booked) {
    return withCard(
      <Stack spacing={2} role="status" sx={{ alignItems: "flex-start" }}>
        <Typography variant="h5" component="p">
          {t("booking.success.title")}
        </Typography>
        <Typography color="text.secondary">
          {t("booking.success.text", {
            date: calendarDayName(booked.date, i18n.language),
            time: booked.time,
          })}
        </Typography>
        <Button
          variant="outlined"
          onClick={() => {
            // Clearing here, not in onSubmit: after onSubmit the form marks itself as
            // submitted again, and every empty field would show its error.
            reset(startValues());
            setBooked(null);
          }}
        >
          {t("booking.success.another")}
        </Button>
      </Stack>,
    );
  }

  if (dateOptions.isPending) return <LoadingState label={t("common.loading")} />;

  if (dateOptions.isError) {
    return (
      <ErrorState
        title={t("booking.loadDatesFailed")}
        retryLabel={t("booking.retry")}
        onRetry={() => void dateOptions.refetch()}
      />
    );
  }

  if (dateOptions.data.length === 0) {
    return <EmptyState title={t("booking.noDates")} description={t("booking.noDatesHint")} />;
  }

  const pickerLabel = { mb: 0.75, fontSize: "1.05rem", color: "primary.dark" };
  // The day and the time are groups of buttons, so screen readers need a name for each group.
  // The ref and tabIndex let the form move there when the day or the time is missing.
  const pickerGroup = (
    name: "day" | "time",
    { field, fieldState }: typeof dateField | typeof timeField,
  ) => ({
    ref: field.ref,
    role: "group",
    tabIndex: -1,
    "aria-labelledby": `booking-${name}`,
    "aria-describedby": fieldState.error ? `booking-${name}-error` : undefined,
    sx: { outline: "none", scrollMarginTop: "72px" }, // stop below the sticky navbar
  });

  // What to say under the time field while it has nothing to choose from.
  const timeHint = !date
    ? t("booking.pickDayFirst")
    : availability.isPending
      ? t("common.loading")
      : undefined;

  return withCard(
    <Stack
      component="form"
      noValidate
      spacing={{ xs: 2, md: 1.75 }}
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
    >
      <Box {...pickerGroup("day", dateField)}>
        <Typography id="booking-day" sx={pickerLabel}>
          {t("booking.chooseDay")}
        </Typography>
        <DayPicker
          days={dateOptions.data}
          value={dateField.field.value}
          onChange={(day) => {
            dateField.field.onChange(day);
            // A time belongs to one day, so choosing another day clears it.
            setValue("scheduledAt", "");
          }}
        />
        {dateField.fieldState.error && (
          <Typography id="booking-day-error" color="error" variant="body2" sx={{ mt: 0.5 }}>
            {dateField.fieldState.error.message}
          </Typography>
        )}
      </Box>
      <Box {...pickerGroup("time", timeField)}>
        <Typography id="booking-time" sx={pickerLabel}>
          {t("booking.chooseTime")}
        </Typography>
        {timeHint ? (
          <Typography color="text.secondary" variant="body2">
            {timeHint}
          </Typography>
        ) : (
          slots.length > 0 && (
            <TimePicker
              slots={slots}
              value={timeField.field.value}
              onChange={timeField.field.onChange}
            />
          )
        )}
        {timeField.fieldState.error && (
          <Typography id="booking-time-error" color="error" variant="body2" sx={{ mt: 0.5 }}>
            {timeField.fieldState.error.message}
          </Typography>
        )}
      </Box>
      {/* Name, phone and age on one line on wide screens. */}
      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { sm: "1fr 1fr", md: "1.4fr 1.2fr 0.6fr" },
        }}
      >
        <FormTextField
          name="fullName"
          control={control}
          label={t("booking.fullName")}
          autoComplete="name"
          required
        />
        <FormTextField
          name="phone"
          control={control}
          label={t("booking.phone")}
          type="tel"
          autoComplete="tel"
          required
          // Phone numbers read left to right in Arabic too.
          slotProps={{ htmlInput: { dir: "ltr" } }}
        />
        <FormTextField
          name="age"
          control={control}
          label={t("booking.age")}
          required
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
      </Box>
      {availability.isError && (
        <ErrorState
          title={t("booking.loadTimesFailed")}
          retryLabel={t("booking.retry")}
          onRetry={() => void availability.refetch()}
        />
      )}
      {availability.isSuccess && slots.length === 0 && (
        <Alert severity="info">{t("booking.noTimes")}</Alert>
      )}
      <FormTextField
        name="notes"
        control={control}
        label={t("booking.notes")}
        multiline
        minRows={1}
        maxRows={3}
      />
      {bookingError && <Alert severity="error">{t(`booking.errors.${bookingError}`)}</Alert>}
      <Button
        type="submit"
        variant="contained"
        size="large"
        loading={isSubmitting}
        sx={{ alignSelf: { sm: "flex-start" }, px: 4 }}
      >
        {t("booking.submit")}
      </Button>
    </Stack>,
  );
};
