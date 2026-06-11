// Master-detail workspace for a single customer: the customer master list
// stays visible on the left, the tabbed detail renders on the right.
import { useParams } from "react-router-dom";
import { CustomerMasterList } from "../components/CustomerMasterList.tsx";
import { CustomerDetail } from "./CustomerDetail.tsx";

export function CustomerWorkspace() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_1fr]">
      <aside className="hidden lg:block">
        <CustomerMasterList activeId={id} />
      </aside>
      <div className="min-w-0">
        <CustomerDetail />
      </div>
    </div>
  );
}
