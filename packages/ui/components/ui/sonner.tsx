"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-[#38B2AC]" />,
        info: <InfoIcon className="size-4 text-[#6C63FF]" />,
        warning: <TriangleAlertIcon className="size-4 text-amber-500" />,
        error: <OctagonXIcon className="size-4 text-red-400" />,
        loading: <Loader2Icon className="size-4 text-[#6B7280] animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast: [
            "font-sans",
            "!bg-bg-base",
            "!text-fg-primary",
            "!border-transparent",
            "!rounded-2xl",
            "!shadow-extruded",
            "!px-4 !py-3",
            "!gap-3",
          ].join(" "),
          title: "!font-display !font-bold !text-fg-primary !text-sm",
          description: "!text-fg-muted !text-xs",
          actionButton: [
            "!bg-accent",
            "!text-white",
            "!text-xs",
            "!font-bold",
            "!rounded-xl",
            "!px-3 !py-1.5",
            "!shadow-extruded-sm",
            "hover:!scale-105",
            "active:!scale-95",
            "active:!shadow-inset-sm",
            "transition-all duration-300",
          ].join(" "),
          cancelButton: [
            "!bg-bg-base",
            "!text-fg-muted",
            "!text-xs",
            "!font-medium",
            "!rounded-xl",
            "!px-3 !py-1.5",
            "!shadow-extruded-sm",
            "hover:!scale-105",
            "active:!scale-95",
            "transition-all duration-300",
          ].join(" "),
          closeButton: [
            "!bg-bg-base",
            "!text-fg-muted",
            "!border-transparent",
            "!shadow-[var(--neu-shadow-extruded-xs)]",
            "hover:!text-fg-primary",
            "transition-colors duration-300",
          ].join(" "),
          icon: "!mt-0",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
export { toast } from "sonner"

