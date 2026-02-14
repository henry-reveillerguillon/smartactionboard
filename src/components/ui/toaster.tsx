import { useToast } from "@/hooks/use-toast";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/toast";
import { CheckCircle2, Sparkles } from "lucide-react";

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, variant, ...props }) {
        const isSuccess = variant === ("success" as any);
        return (
          <Toast key={id} variant={variant} {...props}>
            <div className="flex items-center gap-3.5">
              {isSuccess && (
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-full bg-success/20 flex items-center justify-center ring-2 ring-success/30">
                    <CheckCircle2 className="w-5 h-5 text-success" />
                  </div>
                  <Sparkles className="absolute -top-1 -right-1 w-3.5 h-3.5 text-success animate-pulse" />
                </div>
              )}
              <div className="grid gap-0.5">
                {title && <ToastTitle className={isSuccess ? "text-success font-bold" : ""}>{title}</ToastTitle>}
                {description && <ToastDescription className={isSuccess ? "text-success/80" : ""}>{description}</ToastDescription>}
              </div>
            </div>
            {action}
            <ToastClose />
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}