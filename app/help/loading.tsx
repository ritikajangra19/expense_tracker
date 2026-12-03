import { Bone, CardSkeleton, PageSkeleton } from "@/components/Skeleton";

export default function HelpLoading() {
  return (
    <PageSkeleton label="help">
      <div className="flex flex-col gap-3">
        <Bone className="h-10 w-28" />
        <Bone className="h-5 w-full max-w-md" />
        <Bone className="h-10 w-36" />
      </div>
      <CardSkeleton lines={3} />
      <CardSkeleton lines={3} />
    </PageSkeleton>
  );
}
