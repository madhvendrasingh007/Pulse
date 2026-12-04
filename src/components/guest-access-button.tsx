"use client";

import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";

/** Opens a deliberately limited, read-only view using only data already on this device. */
export function GuestAccessButton() {
  const router = useRouter();
  const enterGuestView = () => {
    document.cookie = `pulse-guest-mode=1; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 12}${location.protocol === "https:" ? "; Secure" : ""}`;
    router.replace("/");
    router.refresh();
  };

  return <button type="button" className="lg-guest" onClick={enterGuestView}>
    <Eye size={16}/><span>View as guest</span><small>Read-only</small>
  </button>;
}
