// Nơi duy nhất feature rates export ra ngoài.
export { autoEnsureMonthRates, getMonthlyRates, getProbationRate, getRatesForMonth } from "./service";
export { RatesForm } from "./components/rates-form";
export { ProbationRateForm } from "./components/probation-rate-form";
export { EnsureRatesForm } from "./components/ensure-rates-form";
export type { MonthlyRates, RateRow, RateShift, ShiftRates } from "./types";
