"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { DndContext, closestCorners, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Column } from "../components/Column";
import { TaskModal } from "../components/TaskModal";
import { NewTaskModal } from "../components/NewTaskModal";
import { ProfileDropdown } from "../components/ProfileDropdown";
import { OrgSetup } from "../components/OrgSetup";
import { ProjectSetup } from "../components/ProjectSetup";
import { OrgMembers } from "../components/OrgMembers";
import { TaskActionZones, ARCHIVE_ZONE_ID, TRASH_ZONE_ID } from "../components/TaskActionZones";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Login } from "../components/Login";
import { InviteAccept } from "../components/InviteAccept";
import { WelcomeOnboarding } from "../components/WelcomeOnboarding";
import { AppTour } from "../components/AppTour";
import { SecurityNoticeModal } from "../components/SecurityNoticeModal";
import { ActivityFeed, type ActivityEvent } from "../components/ActivityHistory";
import { ThemeToggle } from "../components/ThemeToggle";
import { PlanBadge, PlanLimitNotice } from "../components/PlanUI";
import { countActiveTasks, useOrganizationSubscription } from "@/lib/subscription";
import { LEGAL } from "@/lib/legal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { supabase } from "@/lib/supabase";
import {
  useHashRoute,
  navigate,
  closeOverlay,
  readLastProject,
  writeLastProject,
  readLastOrg,
  writeLastOrg,
  readAuthErrorFromUrl,
  clearAuthErrorFromUrl,
  readPendingInvite,
  writePendingInvite,
  clearPendingInvite,
  type RouteModal,
} from "@/lib/hash-route";
import type { Session } from "@supabase/supabase-js";

// Vercel çökme hatasını önlemek için LandingPage'i SSR olmadan içeri aktarıyoruz
const LandingPageWithoutSSR = dynamic(() => import("../components/LandingPage"), {
  ssr: false,
  loading: () => <div className="min-h-screen bg-black" />
});

const COLUMNS = ["Yapılacaklar", "Devam Edenler", "Tamamlananlar"];

interface Task {
  id: string;
  title: string;
  status: string;
  tag: string;
  description: string | null;
  position: number;
  due_date: string | null;
  assignee: string | null;
  priority: string;
}

interface SupabaseTask extends Omit<Task, "id"> {
  id: string | number;
}

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [orgCheckLoading, setOrgCheckLoading] = useState(true);
  // Adres çubuğundaki hash (#pano/<proje> vb.) uygulamanın tek doğru kaynağı
  const route = useHashRoute();
  // Kabul edilen / reddedilen davet jetonları: bir daha davet ekranı açılmasın
  const handledInvites = useRef<Set<string>>(new Set());
  const [validProjectId, setValidProjectId] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const projectId =
    route.view === "pano" && route.projectId && route.projectId === validProjectId
      ? route.projectId
      : null;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectActivity, setProjectActivity] = useState<ActivityEvent[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newTag, setNewTag] = useState("Yazılım");
  const [newPriority, setNewPriority] = useState("Medium");
  const [newAssignee, setNewAssignee] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [orgMembers, setOrgMembers] = useState<string[]>([]);
  const [currentUserFullName, setCurrentUserFullName] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [legalOnly, setLegalOnly] = useState(false);
  const [founderNumber, setFounderNumber] = useState<number | null>(null);
  const [founderOnly, setFounderOnly] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<Task | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const { plan, limits } = useOrganizationSubscription(organizationId);

  useEffect(() => {
    if (limits.maxTasks === null) setPlanNotice(null);
  }, [plan, limits.maxTasks]);

  const isFormOpen = route.modal === "yeni-gorev";
  const showOrgMembers = route.modal === "uyeler";
  const selectedTask = route.taskId
    ? tasks.find((t) => t.id === route.taskId) ?? null
    : null;

  const openOverlay = (modal: RouteModal) =>
    navigate({ view: "pano", projectId, modal }, { overlay: true });
  const openTask = (task: Task) =>
    navigate({ view: "pano", projectId, taskId: task.id }, { overlay: true });
  const closeCurrentOverlay = () => closeOverlay(route);

  const handleProjectSelected = (id: string) => {
    setValidProjectId(id);
    writeLastProject(id);
    navigate({ view: "pano", projectId: id });
  };

  // Adreste davet varsa o, yoksa giriş öncesi saklanan davet (Google / magic link dönüşü hash'i siler)
  const hashInvite =
    route.view === "pano" &&
    route.projectId &&
    route.inviteToken &&
    !handledInvites.current.has(route.inviteToken)
      ? { projectId: route.projectId, token: route.inviteToken }
      : null;
  const storedInvite = readPendingInvite();
  const pendingInvite = session
    ? hashInvite ?? (storedInvite && !handledInvites.current.has(storedInvite.token) ? storedInvite : null)
    : null;

  const handleInviteAccepted = (invitedProjectId: string, invitedOrganizationId: string) => {
    if (pendingInvite) handledInvites.current.add(pendingInvite.token);
    clearPendingInvite();
    setOrganizationId(invitedOrganizationId);
    setValidProjectId(invitedProjectId);
    writeLastProject(invitedProjectId);
    navigate({ view: "pano", projectId: invitedProjectId }, { replace: true });
  };

  const handleInviteDecline = () => {
    if (pendingInvite) handledInvites.current.add(pendingInvite.token);
    clearPendingInvite();
    navigate({ view: "projeler" }, { replace: true });
  };

  const handleInviteSwitchAccount = async () => {
    // Davet saklı kalır; yeni hesapla giriş yapınca ekran yine gelir
    if (hashInvite) writePendingInvite(hashInvite);
    await supabase.auth.signOut();
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Enter kartı açar; Space ile klavye sürüklemesi başlar.
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    })
  );

  const fetchTasks = async () => {
    if (!projectId) return;
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("project_id", projectId)
      .order("position", { ascending: true });

    if (error) {
      console.error("Görevler çekilirken hata oluştu:", error.message);
      setLoading(false);
      return;
    }

    if (data) {
      setTasks((data as SupabaseTask[]).map((t) => ({ ...t, id: t.id.toString() })));
    }
    setLoading(false);
  };

  const fetchProjectActivity = async () => {
    if (!projectId) return;
    // Plan bazlı geçmiş penceresi: Free 7 gün, Pro 90 gün, Business sınırsız.
    const cutoffIso =
      limits.historyDays === null
        ? "1970-01-01T00:00:00.000Z"
        : new Date(Date.now() - limits.historyDays * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("activity_events")
      .select("id, actor_name, event_type, task_title, created_at")
      .eq("project_id", projectId)
      .gte("created_at", cutoffIso)
      .order("created_at", { ascending: false })
      .limit(15);

    if (error) {
      console.error("Proje aktivitesi alınamadı:", error.message);
      return;
    }
    setProjectActivity((data ?? []) as ActivityEvent[]);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      // Google/magic link hata dönüşünü okunur mesaja çevir, adresi temizle
      const message = readAuthErrorFromUrl();
      if (message) {
        setAuthError(message);
        clearAuthErrorFromUrl("#giris");
      }
      setSession(session);
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (!session) {
          // Oturum kapanınca eski kullanıcıya ait durumu sıfırla
          setOrganizationId(null);
          setValidProjectId(null);
          setOrgCheckLoading(true);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const checkOrganization = async (userId: string) => {
    setOrgCheckLoading(true);
    const { data, error } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Organizasyon kontrolünde hata:", error.message);
    }

    const ids = (data ?? []).map((row) => row.organization_id).filter(Boolean);

    if (ids.length > 0) {
      // Öncelik: adresteki organizasyon → son kullanılan → ilk üyelik
      const preferred = route.organizationId && ids.includes(route.organizationId) ? route.organizationId : null;
      const last = readLastOrg();
      const chosen = preferred ?? (last && ids.includes(last) ? last : ids[0]);
      setOrganizationId(chosen);
      writeLastOrg(chosen);
    } else {
      setOrganizationId(null);
      writeLastOrg(null);
    }
    setOrgCheckLoading(false);
  };

  const handleOrganizationChange = (nextOrganizationId: string) => {
    setOrganizationId(nextOrganizationId);
    setValidProjectId(null);
    writeLastOrg(nextOrganizationId);
    writeLastProject(null);
    navigate({ view: "projeler", organizationId: nextOrganizationId });
  };

  const sessionUserId = session?.user.id ?? null;

  useEffect(() => {
    if (sessionUserId) {
      checkOrganization(sessionUserId);
    }
  }, [sessionUserId]);

  useEffect(() => {
    if (!sessionUserId) {
      setUserId(null);
      setShowOnboarding(false);
      setShowTour(false);
      setFounderNumber(null);
      setFounderOnly(false);
      setCurrentUserFullName(null);
      return;
    }

    const checkOnboardingStatus = async () => {
      setUserId(sessionUserId);

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("onboarding_completed, terms_accepted_at, terms_version, founder_number, founder_welcome_seen")
        .eq("id", sessionUserId)
        .maybeSingle();

      if (!error && profile) {
        const number =
          typeof profile.founder_number === "number" ? profile.founder_number : null;
        setFounderNumber(number);

        if (!profile.onboarding_completed) {
          setLegalOnly(false);
          setFounderOnly(false);
          setShowOnboarding(true);
        } else if (!profile.terms_accepted_at || profile.terms_version !== LEGAL.termsVersion) {
          // Eski kullanıcı veya metin güncellendi: Kullanım Şartları'nı yeniden onaylat
          setLegalOnly(true);
          setFounderOnly(false);
          setShowOnboarding(true);
        } else if (number && !profile.founder_welcome_seen) {
          // Mevcut kurucu üyeye ilk girişte bir kez tebrik mesajını göster
          setLegalOnly(false);
          setFounderOnly(true);
          setShowOnboarding(true);
        }
      }
    };

    checkOnboardingStatus();
  }, [sessionUserId]);

  useEffect(() => {
    if (!session) {
      setCurrentUserFullName(null);
      return;
    }

    const fetchOwnProfile = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", session.user.id)
        .single();

      if (!error && data) {
        setCurrentUserFullName(data.full_name);
      }
    };

    fetchOwnProfile();
  }, [session]);

  useEffect(() => {
    if (!organizationId) {
      setOrgMembers([]);
      return;
    }

    const fetchOrgMembers = async () => {
      try {
        const { data: memberRows, error } = await supabase
        .from("organization_members")
        .select("user_id")
        .eq("organization_id", organizationId);

      if (error) {
        console.error(error);
        return;
      }

      const userIds = memberRows.map((m: any) => m.user_id);

      const { data: users, error: usersError } = await supabase.rpc(
        "get_users_by_ids",
        {
          user_ids: userIds,
        }
      );

      if (usersError) {
        console.error(usersError);
        return;
      }

      setOrgMembers(users.map((u: any) => u.email));
      } catch (err: any) {
        // Beklenmeyen JavaScript hataları için
        console.error("Beklenmeyen Hata:", err?.message || err);
      }
    };

    fetchOrgMembers();
  }, [organizationId]);

  useEffect(() => {
    if (!session || !organizationId || !projectId) return;

    setTasks([]);
    setProjectActivity([]);
    setLoading(true);
    fetchTasks();
    fetchProjectActivity();

    const channel = supabase
      .channel(`realtime-tasks-${projectId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `project_id=eq.${projectId}` },
        () => {
          fetchTasks();
          fetchProjectActivity();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, organizationId, projectId, plan]);

  // Durum -> adres: kullanıcıyı doğru hash'e yönlendir
  useEffect(() => {
    if (authLoading) return;

    // Davet linki: giriş yoksa sakla ve giriş sayfasına yönlendir
    const linkInvite =
      route.view === "pano" &&
      route.projectId &&
      route.inviteToken &&
      !handledInvites.current.has(route.inviteToken)
        ? { projectId: route.projectId, token: route.inviteToken }
        : null;
    if (linkInvite) writePendingInvite(linkInvite);

    if (!session) {
      if (route.view !== "ana" && route.view !== "giris") {
        navigate({ view: "giris" }, { replace: true });
      }
      return;
    }

    // Bekleyen davet, organizasyon / proje kontrollerinden önce gelir:
    // organizasyonu olmayan davetli #organizasyon'a atılmamalı.
    const stored = readPendingInvite();
    const pending = linkInvite ?? (stored && !handledInvites.current.has(stored.token) ? stored : null);
    if (pending) {
      if (!linkInvite) {
        navigate(
          { view: "pano", projectId: pending.projectId, inviteToken: pending.token },
          { replace: true }
        );
      }
      return;
    }

    if (orgCheckLoading) return;

    if (!organizationId) {
      if (route.view !== "organizasyon") {
        navigate({ view: "organizasyon" }, { replace: true });
      }
      return;
    }

    if (route.view === "projeler") return;
    if (route.view === "pano" && route.projectId) return;

    const last = readLastProject();
    navigate(
      last ? { view: "pano", projectId: last } : { view: "projeler", organizationId },
      { replace: true }
    );
  }, [authLoading, session, orgCheckLoading, organizationId, route.view, route.projectId, route.inviteToken]);

  // Adresteki proje gerçekten bu organizasyona ait mi?
  useEffect(() => {
    if (!session || !organizationId || route.view !== "pano" || !route.projectId) return;
    if (route.inviteToken) return; // davet ekranı kendi akışını yönetir
    const target = route.projectId;
    if (validProjectId === target) return;

    let cancelled = false;
    supabase
      .from("projects")
      .select("id, organization_id")
      .eq("id", target)
      .maybeSingle()
      .then(async ({ data }) => {
        if (cancelled) return;
        if (data && data.organization_id === organizationId) {
          setValidProjectId(target);
          writeLastProject(target);
          return;
        }
        // Kullanıcı birden fazla organizasyondaysa (ör. davetle katıldı) proje başka
        // bir organizasyona ait olabilir; üyeyse oraya geç.
        if (data) {
          const { data: membership } = await supabase
            .from("organization_members")
            .select("organization_id")
            .eq("user_id", session.user.id)
            .eq("organization_id", data.organization_id)
            .maybeSingle();
          if (cancelled) return;
          if (membership) {
            setOrganizationId(data.organization_id);
            writeLastOrg(data.organization_id);
            setValidProjectId(target);
            writeLastProject(target);
            return;
          }
        }
        writeLastProject(null);
        navigate({ view: "projeler", organizationId }, { replace: true });
      });

    return () => {
      cancelled = true;
    };
  }, [session, organizationId, route.view, route.projectId, route.inviteToken, validProjectId]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    if (organizationId && limits.maxTasks !== null) {
      const activeTaskCount = await countActiveTasks(organizationId);
      if (activeTaskCount !== null && activeTaskCount >= limits.maxTasks) {
        closeCurrentOverlay();
        setPlanNotice(
          `${plan === "FREE" ? "Free" : plan} planında en fazla ${limits.maxTasks} aktif görev olabilir. Sınırsız görev için Pro plana yükselt.`
        );
        return;
      }
    }

    closeCurrentOverlay();

    const columnTasks = tasks.filter((t) => t.status === "Yapılacaklar");
    const maxPosition = columnTasks.length > 0
      ? Math.max(...columnTasks.map((t) => t.position))
      : 0;

    const { error: insertError } = await supabase.from("tasks").insert([
      {
        title: newTitle,
        status: "Yapılacaklar",
        tag: newTag,
        description: newDescription || "",
        position: maxPosition + 1000,
        assignee: newAssignee || session?.user?.email || null,
        due_date: newDueDate || null,
        priority: newPriority,
        project_id: projectId,
      },
    ]);
    if (insertError) {
      if (insertError.message?.includes("plan_limit_reached")) {
        setPlanNotice(
          `${plan === "FREE" ? "Free" : plan} planında en fazla ${limits.maxTasks} aktif görev olabilir. Sınırsız görev için Pro plana yükselt.`
        );
      } else {
        console.error("Görev eklenemedi:", insertError.message);
        setActionNotice("Görev eklenemedi, tekrar dene.");
      }
      return;
    }
    setNewTitle("");
    setNewDescription("");
    setNewDueDate("");
    setNewPriority("Medium");
    setNewAssignee("");
    setNewTag("Yazılım");
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prevTasks) => prevTasks.filter((t) => t.id !== id));
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) fetchTasks();
  };

  const handleArchiveTask = async (task: Task) => {
    // Arşivlenen görev panodan kalkar; kayıt silinmez (status = "Arşiv").
    setTasks((prevTasks) => prevTasks.filter((t) => t.id !== task.id));
    setActionNotice(`"${task.title}" arşivlendi.`);
    const { error } = await supabase
      .from("tasks")
      .update({ status: "Arşiv", position: 0 })
      .eq("id", task.id);
    if (error) fetchTasks();
  };

  useEffect(() => {
    if (!actionNotice) return;
    const timer = setTimeout(() => setActionNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [actionNotice]);

  const handleUpdateDescription = async (id: string, description: string) => {
    setTasks((prevTasks) =>
      prevTasks.map((t) => (t.id === id ? { ...t, description } : t))
    );

    const { error } = await supabase
      .from("tasks")
      .update({ description })
      .eq("id", id);

    if (error) fetchTasks();
  };

  const handleUpdateMeta = async (
    id: string,
    updates: {
      due_date?: string | null;
      assignee?: string | null;
      priority?: string;
      status?: string;
    }
  ) => {
    setTasks((prevTasks) =>
      prevTasks.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );

    const { error } = await supabase
      .from("tasks")
      .update(updates)
      .eq("id", id);

    if (error) fetchTasks();
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setDraggingId(null);
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeId === overId) return;

    const activeTask = tasks.find((t) => t.id === activeId);
    if (!activeTask) return;

    // Sol/sağdaki arşiv ve çöp hedefleri
    if (overId === ARCHIVE_ZONE_ID) {
      await handleArchiveTask(activeTask);
      return;
    }
    if (overId === TRASH_ZONE_ID) {
      setPendingDeleteTask(activeTask);
      return;
    }

    const isOverColumn = COLUMNS.includes(overId);
    const targetStatus = isOverColumn
      ? overId
      : tasks.find((t) => t.id === overId)?.status;

    if (!targetStatus) return;

    const columnTasks = tasks
      .filter((t) => t.status === targetStatus && t.id !== activeId)
      .sort((a, b) => a.position - b.position);

    let newPosition: number;

    if (isOverColumn) {
      const maxPos = columnTasks.length > 0
        ? Math.max(...columnTasks.map((t) => t.position))
        : 0;
      newPosition = maxPos + 1000;
    } else {
      const overIndex = columnTasks.findIndex((t) => t.id === overId);

      if (overIndex === -1) {
        const maxPos = columnTasks.length > 0
          ? Math.max(...columnTasks.map((t) => t.position))
          : 0;
        newPosition = maxPos + 1000;
      } else {
        const prevTask = columnTasks[overIndex - 1];
        const nextTask = columnTasks[overIndex];

        if (prevTask && nextTask) {
          newPosition = (prevTask.position + nextTask.position) / 2;
        } else if (!prevTask && nextTask) {
          newPosition = nextTask.position / 2;
        } else {
          newPosition = nextTask.position + 1000;
        }
      }
    }

    setTasks((prevTasks) =>
      prevTasks.map((t) =>
        t.id === activeId
          ? { ...t, status: targetStatus, position: newPosition }
          : t
      )
    );

    await supabase
      .from("tasks")
      .update({ status: targetStatus, position: newPosition })
      .eq("id", activeId);
  };

  if (authLoading) {
    return <DashboardSkeleton />;
  }

  if (!session) {
    if (route.view === "ana") {
      return <LandingPageWithoutSSR onStart={() => navigate({ view: "giris" })} />;
    }

    return <Login initialError={authError ?? undefined} />;
  }

  if (orgCheckLoading) {
    return <DashboardSkeleton />;
  }

  if (pendingInvite) {
    return (
      <InviteAccept
        key={pendingInvite.token}
        session={session}
        token={pendingInvite.token}
        onAccepted={handleInviteAccepted}
        onDecline={handleInviteDecline}
        onSwitchAccount={handleInviteSwitchAccount}
      />
    );
  }

  if (!organizationId) {
    return (
      <OrgSetup
        session={session}
        onOrgCreated={() => checkOrganization(session.user.id)}
      />
    );
  }

  if (route.view === "projeler") {
    return (
      <ProjectSetup
        session={session}
        organizationId={organizationId}
        onProjectSelected={handleProjectSelected}
        onOrganizationChange={handleOrganizationChange}
        preferredOrganizationId={route.organizationId}
      />
    );
  }

  // Yönlendirme ya da proje doğrulaması sürerken iskelet göster
  if (!projectId || loading) {
    return <DashboardSkeleton />;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(event) => setDraggingId(String(event.active.id))}
      onDragCancel={() => setDraggingId(null)}
      onDragEnd={handleDragEnd}
    >
      {showOnboarding && userId && (
        <WelcomeOnboarding
          userId={userId}
          legalOnly={legalOnly}
          founderNumber={founderNumber}
          founderOnly={founderOnly}
          onComplete={() => {
            setShowOnboarding(false);
            if (founderOnly) {
              setFounderOnly(false);
              return;
            }
            if (!legalOnly) setShowTour(true);
          }}
        />
      )}

      {showTour && <AppTour onTourEnd={() => setShowTour(false)} />}

      {!showOnboarding && !showTour && userId && <SecurityNoticeModal userId={userId} />}

      <div className="min-h-screen bg-canvas font-sans">
        <a
          href="#icerik"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-lg focus:outline focus:outline-2 focus:outline-brand"
        >
          İçeriğe geç
        </a>
        <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-line">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8 h-16 md:h-[72px] flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg md:text-xl font-black text-ink tracking-tight">
                  Nebula
                </h1>
                <span className="text-[10px] bg-brand-soft text-brand font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                  Canlı
                </span>
                <PlanBadge plan={plan} />
              </div>
              <p className="hidden sm:block text-xs text-ink-muted font-medium mt-0.5 truncate">
                Görevlerinizi tek yerde yönetin.
              </p>
            </div>

            <div className="flex items-center gap-1 md:gap-2 shrink-0">
              <button
                onClick={() => navigate({ view: "projeler", organizationId })}
                className="hidden sm:inline-flex text-xs text-ink-muted hover:text-brand font-semibold px-3 py-2 rounded-lg hover:bg-brand-soft transition-all"
                title="Proje Değiştir"
              >
                Projeler
              </button>
              <button
                onClick={() => openOverlay("uyeler")}
                data-tour="members"
                className="hidden sm:inline-flex text-xs text-ink-muted hover:text-brand font-semibold px-3 py-2 rounded-lg hover:bg-brand-soft transition-all"
                title="Üye Ekle"
              >
                Üyeler
              </button>

              <ThemeToggle />

              <ProfileDropdown
                fullName={currentUserFullName}
                email={session.user.email ?? null}
                onLogout={handleLogout}
              />

              <button
                type="button"
                onClick={() => openOverlay("yeni-gorev")}
                data-tour="add-task"
                className="bg-strong hover:bg-strong-hover text-on-strong w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center shadow-sm transition-all ml-1"
                title="Yeni Görev"
                aria-label="Yeni görev oluştur"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              </button>
            </div>
          </div>

          {/* Mobilde Projeler / Üyeler erişimi */}
          <div className="sm:hidden flex items-center gap-2 px-4 pb-3">
            <button
              onClick={() => navigate({ view: "projeler", organizationId })}
              className="text-xs text-ink-muted hover:text-brand font-semibold px-3 py-1.5 rounded-lg hover:bg-brand-soft transition-all border border-line"
            >
              Projeler
            </button>
            <button
              onClick={() => openOverlay("uyeler")}
              data-tour="members"
              className="text-xs text-ink-muted hover:text-brand font-semibold px-3 py-1.5 rounded-lg hover:bg-brand-soft transition-all border border-line"
            >
              Üyeler
            </button>
          </div>
        </header>

        <main id="icerik" className="max-w-[1400px] mx-auto p-4 md:p-8">
          {planNotice && (
            <div className="mb-4">
              <PlanLimitNotice title="Görev limiti doldu" description={planNotice} />
            </div>
          )}
          <div data-tour="kanban" role="group" aria-label="Görev panosu" className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {COLUMNS.map((colTitle) => (
              <Column
                key={colTitle}
                title={colTitle}
                tasks={tasks.filter((t) => t.status === colTitle)}
                onDeleteTask={handleDeleteTask}
                onTaskClick={openTask}
              />
            ))}
          </div>

          <div className="mt-8">
            <ActivityFeed events={projectActivity} rangeDays={limits.historyDays} />
          </div>

          {process.env.NODE_ENV === "development" && (
            <button
              type="button"
              onClick={() => {
                setShowOnboarding(true);
                setShowTour(false);
              }}
              className="fixed bottom-4 right-4 z-50 bg-indigo-600/80 hover:bg-indigo-600 text-white text-[11px] font-mono px-3 py-1.5 rounded-lg backdrop-blur-md border border-brand-line/30"
            >
              🧪 Test Onboarding
            </button>
          )}

          {selectedTask && (
            <TaskModal
              task={selectedTask}
              onClose={closeCurrentOverlay}
              onUpdate={handleUpdateDescription}
              onUpdateMeta={handleUpdateMeta}
              orgMembers={orgMembers}
            />
          )}

          {showOrgMembers && organizationId && (
            <OrgMembers
              organizationId={organizationId}
              projectId={projectId}
              onClose={closeCurrentOverlay}
            />
          )}

          <NewTaskModal
            open={isFormOpen}
            onClose={closeCurrentOverlay}
            onSubmit={handleAddTask}
            title={newTitle}
            onTitleChange={setNewTitle}
            description={newDescription}
            onDescriptionChange={setNewDescription}
            tag={newTag}
            onTagChange={setNewTag}
            assignee={newAssignee}
            onAssigneeChange={setNewAssignee}
            priority={newPriority}
            onPriorityChange={setNewPriority}
            dueDate={newDueDate}
            onDueDateChange={setNewDueDate}
            orgMembers={orgMembers}
            currentUserEmail={session.user.email ?? null}
          />
        </main>

        {draggingId && <TaskActionZones />}

        {actionNotice && (
          <div
            role="status"
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-lg"
          >
            {actionNotice}
          </div>
        )}

        <ConfirmDialog
          open={Boolean(pendingDeleteTask)}
          title="Görevi sil"
          description={
            pendingDeleteTask
              ? `"${pendingDeleteTask.title}" görevi kalıcı olarak silinecek. Bu işlem geri alınamaz.`
              : undefined
          }
          confirmLabel="Sil"
          busy={false}
          onCancel={() => setPendingDeleteTask(null)}
          onConfirm={async () => {
            if (!pendingDeleteTask) return;
            const id = pendingDeleteTask.id;
            setPendingDeleteTask(null);
            await handleDeleteTask(id);
          }}
        />

      </div>
    </DndContext>
  );
}
