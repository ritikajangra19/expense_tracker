import { Bone, CardSkeleton, PageSkeleton } from "@/components/Skeleton";

export default function BudgetsLoading() {
  return (
    <PageSkeleton label="budgets">
      <div className="flex flex-col gap-3">
        <Bone className="h-10 w-40" />
        <Bone className="h-5 w-full max-w-lg" />
      </div>
      <CardSkeleton lines={8} />
    </PageSkeleton>
  );
}
