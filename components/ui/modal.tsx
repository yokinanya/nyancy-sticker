"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Modal = Object.assign(({ children }: { children: ReactNode }) => <>{children}</>, {
  Backdrop({
    children,
    isOpen,
    onOpenChange,
  }: {
    children: ReactNode;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
  }) {
    return (
      <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          {children}
        </Dialog.Portal>
      </Dialog.Root>
    );
  },
  Container({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
    return (
      <div
        className={cn("fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5", className)}
        {...props}
      />
    );
  },
  Dialog({ className, onInteractOutside, ...props }: Dialog.DialogContentProps) {
    const handleInteractOutside: NonNullable<Dialog.DialogContentProps["onInteractOutside"]> = (event) => {
      if (isChoicePopoverTarget(event.target)) event.preventDefault();
      onInteractOutside?.(event);
    };

    return (
      <Dialog.Content
        className={cn("relative rounded-xl p-0 outline-none", className)}
        onInteractOutside={handleInteractOutside}
        {...props}
      />
    );
  },
  CloseTrigger({ className, ...props }: Dialog.DialogCloseProps) {
    return <Dialog.Close className={className} {...props} />;
  },
  Header({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
    return <div className={cn("px-5 pt-5 sm:px-6 sm:pt-6", className)} {...props} />;
  },
  Heading({ className, ...props }: Dialog.DialogTitleProps) {
    return <Dialog.Title className={cn("text-lg font-semibold tracking-tight", className)} {...props} />;
  },
  Description({ className, ...props }: Dialog.DialogDescriptionProps) {
    return <Dialog.Description className={cn("mt-1 text-sm text-muted", className)} {...props} />;
  },
  Body({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
    return <div className={cn("px-5 py-4 sm:px-6", className)} {...props} />;
  },
  Footer({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
    return (
      <div className={cn("flex justify-end gap-2.5 px-5 pb-5 sm:px-6 sm:pb-6", className)} {...props} />
    );
  },
});

function isChoicePopoverTarget(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("[data-choice-popover]"));
}
