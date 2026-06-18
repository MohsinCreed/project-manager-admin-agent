import { useParams, useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useResourceItem } from "../hooks/useResource.ts";
import { OverviewTab } from "./tabs/OverviewTab.tsx";
import { MeetingsTab } from "./tabs/MeetingsTab.tsx";
import { RequirementsTab } from "./tabs/RequirementsTab.tsx";
import { TodosTab } from "./tabs/TodosTab.tsx";
import { BottlenecksTab } from "./tabs/BottlenecksTab.tsx";
import { ArtifactsTab } from "./tabs/ArtifactsTab.tsx";
import { BusinessProcessTab } from "./tabs/BusinessProcessTab.tsx";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "meetings", label: "Meetings" },
  { key: "requirements", label: "Requirements" },
  { key: "todos", label: "To-dos" },
  { key: "bottlenecks", label: "Bottlenecks" },
  { key: "artifacts", label: "Artifacts" },
  { key: "business-process", label: "Business Process" },
];

export function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") ?? "overview";

  const { data: customer, isPending, isError, error, refetch } =
    useResourceItem<any>("/customers", id);

  const reload = () => {
    void refetch();
  };

  if (isError)
    return (
      <p className="text-sm text-destructive">
        {(error as any)?.message ?? "Failed to load customer."}
      </p>
    );
  if (isPending || !customer || !id)
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );

  const activeLabel = TABS.find((t) => t.key === tab)?.label ?? "Overview";

  const setTab = (key: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", key);
    setSearchParams(next);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/customers">Customers</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{customer.name}</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="text-muted-foreground">
                {activeLabel}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="text-xl font-semibold">{customer.name}</h1>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-5">
          <OverviewTab customer={customer} reload={reload} />
        </TabsContent>
        <TabsContent value="meetings" className="mt-5">
          <MeetingsTab customerId={id} onChanged={reload} />
        </TabsContent>
        <TabsContent value="requirements" className="mt-5">
          <RequirementsTab customerId={id} onChanged={reload} />
        </TabsContent>
        <TabsContent value="todos" className="mt-5">
          <TodosTab customerId={id} onChanged={reload} />
        </TabsContent>
        <TabsContent value="bottlenecks" className="mt-5">
          <BottlenecksTab customerId={id} onChanged={reload} />
        </TabsContent>
        <TabsContent value="artifacts" className="mt-5">
          <ArtifactsTab customerId={id} onChanged={reload} />
        </TabsContent>
        <TabsContent value="business-process" className="mt-5">
          <BusinessProcessTab customerId={id} onChanged={reload} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
