import type { CreatedAppointment, Customer } from "@/types/appointments";
import type { CreatedService } from "@/types/services";
import type { AuthUser } from "@/types/user";

const owner = {
  id: "1",
  name: "Usuário Demo",
  email: "demo@schedulepro.dev",
  role: "admin",
};

const customers: Customer[] = [
  { id: "1", name: "Ana Souza", email: "ana.souza@example.com", phone: "(11) 91234-0001" },
  { id: "2", name: "Bruno Lima", email: "bruno.lima@example.com", phone: "(11) 91234-0002" },
  { id: "3", name: "Carla Mendes", email: "carla.mendes@example.com", phone: "(21) 98765-0003" },
  { id: "4", name: "Diego Rocha", email: "diego.rocha@example.com", phone: "(31) 99876-0004" },
  { id: "5", name: "Elisa Martins", email: "elisa.martins@example.com", phone: "(41) 99654-0005" },
];

const services: CreatedService[] = [
  { id: "1", dbId: 1, name: "Corte de cabelo", duration: 30, price: 50, description: "Corte masculino ou feminino", user: owner, created: "2026-10-01T12:00:00.000Z" },
  { id: "2", dbId: 2, name: "Barba", duration: 20, price: 35, description: "Barba com toalha quente", user: owner, created: "2026-10-01T12:00:00.000Z" },
  { id: "3", dbId: 3, name: "Coloração", duration: 90, price: 180, description: "Coloração completa", user: owner, created: "2026-10-01T12:00:00.000Z" },
  { id: "4", dbId: 4, name: "Manicure", duration: 45, price: 40, description: "Mãos com esmaltação", user: owner, created: "2026-10-01T12:00:00.000Z" },
];

const status = (name: string) => ({ id: name, name });

const booking = (
  id: string,
  start: string,
  end: string,
  customer: Customer,
  service: CreatedService,
  statusName: string,
  paymentStatusName: string,
): CreatedAppointment => ({
  id,
  start,
  end,
  customer,
  service: { ...service, description: service.description ?? undefined },
  status: status(statusName),
  paymentStatus: status(paymentStatusName),
});

const [ana, bruno, carla, diego, elisa] = customers;
const [corte, barba, coloracao, manicure] = services;

/**
 * Booking times are generated relative to the day the server starts, so the
 * release demo always has a populated "today" instead of a fixed date that
 * silently becomes past. `dayOffset` is counted from today and the time is
 * local, which is what the dashboard groups by.
 */
const at = (dayOffset: number, hour: number, minute = 0): Date => {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date;
};

const slot = (
  dayOffset: number,
  hour: number,
  minute: number,
  durationMinutes: number,
): { start: string; end: string } => {
  const start = at(dayOffset, hour, minute);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return { start: start.toISOString(), end: end.toISOString() };
};

const scheduled = (
  id: string,
  dayOffset: number,
  hour: number,
  minute: number,
  customer: Customer,
  service: CreatedService,
  statusName: string,
  paymentStatusName: string,
): CreatedAppointment => {
  const { start, end } = slot(dayOffset, hour, minute, service.duration);
  return booking(id, start, end, customer, service, statusName, paymentStatusName);
};

const bookings: CreatedAppointment[] = [
  // Yesterday - already settled, gives the list some history.
  scheduled("1", -1, 14, 0, carla, coloracao, "confirmed", "paid"),
  scheduled("2", -1, 16, 30, diego, manicure, "cancelled", "refunded"),
  // Today - what the dashboard shows under "today's schedule".
  scheduled("3", 0, 9, 0, ana, corte, "confirmed", "paid"),
  scheduled("4", 0, 10, 30, bruno, barba, "in-progress", "pending"),
  scheduled("5", 0, 13, 0, elisa, manicure, "confirmed", "pending"),
  scheduled("6", 0, 15, 0, carla, corte, "pending", "pending"),
  // Next days - "upcoming appointments".
  scheduled("7", 1, 9, 30, diego, barba, "confirmed", "pending"),
  scheduled("8", 1, 11, 0, ana, coloracao, "pending", "pending"),
  scheduled("9", 2, 14, 0, bruno, corte, "confirmed", "paid"),
  scheduled("10", 3, 10, 0, elisa, coloracao, "pending", "pending"),
  scheduled("11", 5, 16, 0, carla, manicure, "confirmed", "pending"),
];

const users: AuthUser[] = [owner];

/** Fresh copy of the fixed values (used once per server process). */
export function createSeed() {
  return structuredClone({ users, customers, services, bookings });
}
