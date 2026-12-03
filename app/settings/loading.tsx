import { Bone, CardSkeleton, PageSkeleton } from "@/components/Skeleton";

export default function SettingsLoading() {
  return (
    <PageSkeleton label="settings">
      <div className="flex flex-col gap-3">
        <Bone className="h-10 w-40" />
        <Bone className="h-5 w-full max-w-md" />
      </div>
      <CardSkeleton lines={3} />
      <CardSkeleton lines={3} />
    </PageSkeleton>
  );
}
