import { Loader2, ShieldCheck } from "lucide-react";

type Props = {
  message: string;
};

export function LoadingState({ message }: Props) {
  return (
    <div className="mt-6 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5" role="status" aria-live="polite">
      <div className="flex items-start gap-4">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-100">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Verifying receipt</p>
          <p className="mt-1 text-sm text-slate-600">{message}</p>
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Checking with the official payment provider</span>
          </div>
        </div>
      </div>
    </div>
  );
}
