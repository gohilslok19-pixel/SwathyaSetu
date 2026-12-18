import {
  BarChart3,
  Bell,
  LayoutDashboard,
  MapPin,
  Megaphone,
  ShieldAlert,
  Stethoscope,
  Target,
  UserCircle2,
  UserCog,
  Users,
} from "lucide-react";
import type { NavItem } from "@/components/layout";

export const SUPERVISOR_NAV_ITEMS: NavItem[] = [
  {
    id: "supervisor-overview",
    label: "Overview",
    href: "/supervisor",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    id: "supervisor-villages",
    label: "Village Monitoring",
    href: "/supervisor/villages",
    icon: <MapPin className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: Village status grid and aggregate monitoring",
  },
  {
    id: "supervisor-asha",
    label: "ASHA Workers",
    href: "/supervisor/asha-workers",
    icon: <Users className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: ASHA activity and sync health monitoring",
  },
  {
    id: "supervisor-assignments",
    label: "Doctor Assignment",
    href: "/supervisor/assignments",
    icon: <Stethoscope className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: Village camp and exceptional visit assignment",
  },
  {
    id: "supervisor-outbreak",
    label: "Outbreak Response",
    href: "/supervisor/outbreak-response",
    icon: <ShieldAlert className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: Response task and alert escalation workflows",
  },
  {
    id: "supervisor-coverage",
    label: "Coverage & Targets",
    href: "/supervisor/coverage",
    icon: <Target className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: Household and demographic screening coverage",
  },
  {
    id: "supervisor-reports",
    label: "Reports & Analytics",
    href: "/supervisor/reports",
    icon: <BarChart3 className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: Aggregated block/village analytics",
  },
  {
    id: "supervisor-users",
    label: "User Management",
    href: "/supervisor/users",
    icon: <UserCog className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: ASHA account and village assignments",
  },
  {
    id: "supervisor-advisories",
    label: "Broadcast Advisory",
    href: "/supervisor/advisories",
    icon: <Megaphone className="h-4 w-4" />,
    disabledReason: "Available in Phase 3: Village/block advisory broadcast",
  },
  {
    id: "supervisor-notifications",
    label: "Notifications",
    href: "/supervisor/notifications",
    icon: <Bell className="h-4 w-4" />,
  },
  {
    id: "supervisor-profile",
    label: "Profile",
    href: "/supervisor/profile",
    icon: <UserCircle2 className="h-4 w-4" />,
  },
];

export const SUPERVISOR_PHASE3_MODULES = [
  { name: "Village Status Grid", detail: "Aggregate village screenings, coverage, and status" },
  { name: "ASHA Sync Monitoring", detail: "Visit counts and 3+ day offline sync warnings" },
  {
    name: "Doctor Assignment",
    detail: "Default village camp assignment + exceptional critical visit requests",
  },
  {
    name: "Response & Advisories",
    detail: "Outbreak response tasks, escalations, and broadcast advisories",
  },
];
