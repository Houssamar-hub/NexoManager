export const TIME_ZONE = "Africa/Casablanca";

export const getCasablancaDateParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
  };
};

// Due dates are stored as UTC midnight of the calendar day: a payment becomes overdue
// only once that day is over in Casablanca.
export const getOverdueCutoff = (now = new Date()) => {
  const today = getCasablancaDateParts(now);
  return new Date(Date.UTC(today.year, today.month - 1, today.day));
};
