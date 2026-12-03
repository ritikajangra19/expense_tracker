import { Bone, CardSkeleton, PageSkeleton } from "@/components/Skeleton";

export default function ExpensesLoading() {
  return (
    <PageSkeleton label="expenses">
      <Bone className="h-10 w-44" />
      <CardSkeleton lines={4} />
      <CardSkeleton lines={1} />
      <CardSkeleton lines={5} />
    </PageSkeleton>
  );
}
