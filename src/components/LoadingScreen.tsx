import { LoaderCircle } from "lucide-react";

type LoadingScreenProps = {
  message?: string;
};

export function LoadingScreen({ message = "Loading..." }: LoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#fff8fc] text-pink-deep"
    >
      <LoaderCircle className="h-10 w-10 animate-spin text-pink" />
      <span className="text-sm font-semibold">{message}</span>
    </div>
  );
}
