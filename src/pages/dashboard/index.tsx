"use client";

import { useState, useEffect, useMemo } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import { getAppLayout } from "@/components/app-layout";
import {
  FileText,
  Plus,
  UserPlus,
  Clock,
  CheckCircle,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/client/api-fetch";
import { AuthUser } from "@/types/user";
import { useTranslation } from "@/i18n/use-translation";
import type {
  BookingsListResponse,
  CreatedAppointment,
} from "@/types/appointments";
import type { ApiErrorResponse } from "@/types/api";
import type { Locale } from "@/types/i18n";

/** How many bookings to pull for the two panels below. */
const SCHEDULE_PAGE_SIZE = 50;
const UPCOMING_LIMIT = 5;

const startOfDay = (value: Date): Date => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const parseStart = (booking: CreatedAppointment): Date | null => {
  if (!booking.start) {
    return null;
  }

  const date = new Date(booking.start);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** "14:30" in the current language, without repeating the date. */
const formatTime = (locale: Locale, value: Date): string =>
  new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);

/** "quinta-feira, 4 de dezembro" — the subtitle of today's panel. */
const formatLongDate = (locale: Locale, value: Date): string =>
  new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(value);

/** Relative day label used by the upcoming panel ("amanhã", "sex."). */
const formatDayLabel = (locale: Locale, value: Date, today: Date): string => {
  const days = Math.round(
    (startOfDay(value).getTime() - today.getTime()) / 86_400_000,
  );

  if (days <= 1) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      days,
      "day",
    );
  }

  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(value);
};

const readApiJson = async <T,>(response: Response) => {
  try {
    return (await response.json()) as T;
  } catch {
    return {} as T;
  }
};

export default function DashboardPage() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [bookings, setBookings] = useState<CreatedAppointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { t, tm, locale } = useTranslation();

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const persistedUser = localStorage.getItem("auth_user");
    if (!persistedUser) {
      setAuthUser(null);
      return;
    }

    try {
      setAuthUser(JSON.parse(persistedUser) as AuthUser);
    } catch {
      setAuthUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadBookings = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await apiFetch(
          `/api/bookings?page=1&limit=${SCHEDULE_PAGE_SIZE}`,
        );

        if (!response.ok) {
          const body = await readApiJson<ApiErrorResponse>(response);
          if (active) {
            setError(body.message ?? "dashboard.loadError");
            setBookings([]);
          }
          return;
        }

        const body = await readApiJson<BookingsListResponse>(response);
        if (active) {
          setBookings(body.bookings ?? []);
        }
      } catch {
        if (active) {
          setError("dashboard.loadError");
          setBookings([]);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadBookings();

    return () => {
      active = false;
    };
  }, []);

  const today = useMemo(() => startOfDay(new Date()), []);

  const { todaysSchedule, upcomingAppointments } = useMemo(() => {
    const withStart = bookings
      .map((booking) => ({ booking, start: parseStart(booking) }))
      .filter(
        (entry): entry is { booking: CreatedAppointment; start: Date } =>
          entry.start !== null,
      )
      .sort((a, b) => a.start.getTime() - b.start.getTime());

    const todayTime = today.getTime();

    return {
      todaysSchedule: withStart.filter(
        (entry) => startOfDay(entry.start).getTime() === todayTime,
      ),
      upcomingAppointments: withStart
        .filter((entry) => startOfDay(entry.start).getTime() > todayTime)
        .slice(0, UPCOMING_LIMIT),
    };
  }, [bookings, today]);

  const displayName = authUser?.name?.trim() || t("layout.defaultUserName");

  const getStatusIcon = (status?: string | null) => {
    switch (status) {
      case "confirmed":
        return <CheckCircle className="h-4 w-4" />;
      case "in-progress":
        return <Clock className="h-4 w-4" />;
      case "pending":
        return <AlertCircle className="h-4 w-4" />;
      default:
        return null;
    }
  };

  const renderPlaceholder = (rows: number, message: string) => {
    if (isLoading) {
      return (
        <div className="space-y-3" aria-label={t("dashboard.loading")}>
          {Array.from({ length: rows }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      );
    }

    return <p className="text-sm text-muted-foreground">{message}</p>;
  };

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Welcome Header */}
        <div>
          <h2 className="text-3xl font-bold text-foreground">
            {t("dashboard.welcome", { name: displayName })}
          </h2>
          <p className="text-muted-foreground">{t("dashboard.subtitle")}</p>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{tm(error)}</AlertDescription>
          </Alert>
        ) : null}

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.quickActionsTitle")}</CardTitle>
            <CardDescription>
              {t("dashboard.quickActionsDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4 mb-4">
              <Button className="flex items-center space-x-2" asChild>
                <Link href="/dashboard/new-appointment">
                  <Plus className="h-4 w-4" />
                  <span>{t("dashboard.newAppointment")}</span>
                </Link>
              </Button>
              <Button
                variant="secondary"
                className="flex items-center space-x-2"
                asChild
              >
                <Link href="/dashboard/new-service">
                  <Sparkles className="h-4 w-4" />
                  <span>{t("dashboard.newService")}</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="flex items-center space-x-2 bg-transparent"
              >
                <UserPlus className="h-4 w-4" />
                <span>{t("dashboard.registerCustomer")}</span>
              </Button>
              <Button
                variant="outline"
                className="flex items-center space-x-2 bg-transparent"
                asChild
              >
                <Link href="/dashboard/bookings">
                  <FileText className="h-4 w-4" />
                  <span>{t("dashboard.viewBookings")}</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Today's Schedule */}
          <div className="lg:col-span-2 flex">
            <Card className="flex w-full flex-col">
              <CardHeader>
                <CardTitle>{t("dashboard.todaysSchedule")}</CardTitle>
                <CardDescription>
                  {formatLongDate(locale, today)}
                  {!isLoading && todaysSchedule.length > 0
                    ? ` • ${t("dashboard.todayCount", {
                        count: todaysSchedule.length,
                      })}`
                    : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                {isLoading || todaysSchedule.length === 0 ? (
                  renderPlaceholder(4, t("dashboard.todayEmpty"))
                ) : (
                  <div className="space-y-4">
                    {todaysSchedule.map(({ booking, start }) => (
                      <div
                        key={booking.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center space-x-4">
                          <div className="text-sm font-medium text-muted-foreground min-w-[80px]">
                            {formatTime(locale, start)}
                          </div>
                          <div>
                            <div className="font-medium">
                              {booking.customer?.name ?? "-"}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {booking.service?.name ?? "-"}
                            </div>
                          </div>
                        </div>
                        <StatusBadge
                          status={booking.status?.name}
                          icon={getStatusIcon(booking.status?.name)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Upcoming Appointments */}
          <div className="flex">
            <Card className="flex w-full flex-col">
              <CardHeader>
                <CardTitle>{t("dashboard.upcomingTitle")}</CardTitle>
                <CardDescription>
                  {t("dashboard.upcomingDescription")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                {isLoading || upcomingAppointments.length === 0 ? (
                  renderPlaceholder(3, t("dashboard.upcomingEmpty"))
                ) : (
                  <div className="space-y-3">
                    {upcomingAppointments.map(({ booking, start }) => (
                      <div
                        key={booking.id}
                        className="p-3 border border-border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex justify-between items-start mb-1 gap-2">
                          <div className="font-medium text-sm">
                            {booking.customer?.name ?? "-"}
                          </div>
                          <div className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDayLabel(locale, start, today)}
                          </div>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {formatTime(locale, start)} •{" "}
                          {booking.service?.name ?? "-"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

DashboardPage.getLayout = getAppLayout;
