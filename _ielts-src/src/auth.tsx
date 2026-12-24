import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import type { Profile } from "./lib/types";
import { loadCourses, type CourseId } from "./lib/courses";

interface AuthCtx {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  courses: CourseId[];   // the student's courses (a teacher and the preview see all)
  ielts: boolean;        // show the IELTS-only parts: Cambridge practice, bands
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [courses, setCourses] = useState<CourseId[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadProfile(uid?: string) {
    if (!uid) { setProfile(null); return; }
    const { data } = await supabase.from("profiles").select("*").eq("id", uid).single();
    // remember the person's time zone the first time (they can change it on their profile)
    if (data && !data.timezone) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) { await supabase.from("profiles").update({ timezone: tz }).eq("id", uid); data.timezone = tz; }
    }
    setCourses(data?.role === "student" ? await loadCourses(uid) : []);
    setProfile((data as Profile) ?? null);
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setTimeout(() => loadProfile(s?.user.id), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <Ctx.Provider value={{
      session, profile, loading,
      isAdmin: profile?.role === "admin",
      courses,
      ielts: profile?.role === "admin" || !!profile?.preview_of || courses.includes("ielts"),
      refreshProfile: () => loadProfile(session?.user.id),
      signOut: async () => { await supabase.auth.signOut(); setProfile(null); },
    }}>
      {children}
    </Ctx.Provider>
  );
}
