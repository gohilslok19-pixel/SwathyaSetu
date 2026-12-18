import {
  Activity,
  Baby,
  Bell,
  FileBarChart2,
  LayoutDashboard,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCircle2,
  Users,
} from "lucide-react";
import type { NavItem } from "@/components/layout";

export const DOCTOR_NAV_ITEMS: NavItem[] = [
  {
    id: "doctor-overview",
    label: "Overview",
    href: "/doctor",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    id: "doctor-rule-evidence",
    label: "Rule Evidence",
    href: "/doctor/rule-evidence",
    icon: <ShieldCheck className="h-4 w-4" />,
    badge: "Phase C",
  },
  {
    id: "doctor-triage",
    label: "Triage Queue",
    href: "/doctor/triage",
    icon: <ShieldAlert className="h-4 w-4" />,
  },
  {
    id: "doctor-patients",
    label: "Patient Records",
    href: "/doctor/patients",
    icon: <Users className="h-4 w-4" />,
  },
  {
    id: "doctor-referrals",
    label: "Referrals",
    href: "/doctor/referrals",
    icon: <Send className="h-4 w-4" />,
  },
  {
    id: "doctor-advice",
    label: "Doctor Advice",
    href: "/doctor/advice",
    icon: <MessageSquarePlus className="h-4 w-4" />,
  },
  {
    id: "doctor-outbreak",
    label: "Outbreak Insights",
    href: "/doctor/outbreak-insights",
    icon: <Activity className="h-4 w-4" />,
  },
  {
    id: "doctor-watchlist",
    label: "Maternal & Child Watchlist",
    href: "/doctor/watchlist",
    icon: <Baby className="h-4 w-4" />,
  },
  {
    id: "doctor-reports",
    label: "Health Reports",
    href: "/doctor/reports",
    icon: <FileBarChart2 className="h-4 w-4" />,
  },
  {
    id: "doctor-notifications",
    label: "Notifications",
    href: "/doctor/notifications",
    icon: <Bell className="h-4 w-4" />,
  },
  {
    id: "doctor-profile",
    label: "Profile",
    href: "/doctor/profile",
    icon: <UserCircle2 className="h-4 w-4" />,
  },
];

export const DOCTOR_PHASE2_MODULES = [
  { name: "Triage Queue", detail: "Severity-first clinical queue with synced alert badges" },
  { name: "Patient Clinical Profile", detail: "Visit timeline, recorded values, and risk reasons" },
  { name: "Referral Workflow", detail: "NEW -> REVIEWED -> REFERRED -> TREATED tracking" },
  {
    name: "Doctor Advice & Watchlist",
    detail: "ASHA follow-up guidance and maternal/child watchlist",
  },
];
