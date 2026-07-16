// Master-detail workspace for a single use case: the use-case master list
// stays visible on the left, the stacked detail renders on the right.
import { useParams } from "react-router-dom";
import { UseCaseMasterList } from "../components/UseCaseMasterList.tsx";
import { UseCaseDetail } from "./UseCaseDetail.tsx";

export function UseCaseWorkspace() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_1fr]">
      <aside className="hidden lg:block">
        <UseCaseMasterList activeId={id} />
      </aside>
      <div className="min-w-0">
        <UseCaseDetail />
      </div>
    </div>
  );
}
