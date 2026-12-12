"use client";

import {
  CopyCheck,
  FolderTree,
  Images,
  Inbox,
  KeyRound,
  Megaphone,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Tabs } from "@/components/ui/heroui-compat";
import { ADMIN_TAB_ROUTES, type AdminTab } from "./admin-tabs";

interface TabDef {
  readonly key: AdminTab;
  readonly title: string;
  readonly Icon: LucideIcon;
}

const BASE_TABS: readonly TabDef[] = [
  { key: "submissions", title: "投稿审核", Icon: Inbox },
  { key: "stickers", title: "表情包", Icon: Images },
  { key: "duplicates", title: "查重", Icon: CopyCheck },
  { key: "categories", title: "分类", Icon: FolderTree },
  { key: "upload", title: "上传", Icon: Upload },
];

const ADMIN_TABS: readonly TabDef[] = [
  { key: "notice", title: "公告", Icon: Megaphone },
  { key: "users", title: "用户", Icon: Users },
  { key: "api-tokens", title: "API 令牌", Icon: KeyRound },
];

interface Props {
  readonly pendingCount: number;
  readonly isAdmin: boolean;
}

export function AdminNavigation({ pendingCount, isAdmin }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const tabs = useMemo(
    () => (isAdmin ? [...BASE_TABS, ...ADMIN_TABS] : BASE_TABS),
    [isAdmin],
  );

  useEffect(() => {
    tabs.forEach((item) => router.prefetch(ADMIN_TAB_ROUTES[item.key]));
  }, [router, tabs]);

  return (
    <nav aria-label="管理后台" className="min-w-0">
      <Tabs
        aria-label="管理后台"
        selectedKey={selectedTab(pathname)}
        onSelectionChange={(key) => router.push(ADMIN_TAB_ROUTES[String(key) as AdminTab])}
      >
        <Tabs.List aria-label="管理后台" indicator="underline" className="admin-tab-list">
          {tabs.map(({ key, title, Icon }) => (
            <Tabs.Tab key={key} id={key} className="admin-tab ui-focus">
              <Icon className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
              <span className="admin-tab-label">{title}</span>
              {key === "submissions" && pendingCount > 0 ? (
                <span className="admin-tab-badge" aria-label={`${pendingCount} 条待审核投稿`}>
                  {pendingCount}
                </span>
              ) : null}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
    </nav>
  );
}

function selectedTab(pathname: string): AdminTab {
  const match = Object.entries(ADMIN_TAB_ROUTES).find(([, path]) => path === pathname);
  return (match?.[0] as AdminTab | undefined) ?? "submissions";
}
