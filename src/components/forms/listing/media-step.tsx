"use client";

import { Field, Input } from "@/components/ui/field";
import { StepFooter } from "@/components/forms/listing/step-forms";
import { saveDemo } from "@/app/actions/creator";
import { useFormAction } from "@/hooks/use-form-action";

export function DemoForm({ projectId, demoUrl, back }: { projectId: string; demoUrl: string | null; back: string }) {
  const { pending, onSubmit, fieldError } = useFormAction(saveDemo.bind(null, projectId));
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Field
        id="demo_url"
        label="Functionality demo URL"
        error={fieldError("demo_url")}
        hint="A live demo, sandbox account or recorded walkthrough (e.g. Loom or YouTube). Required unless you upload a demo video."
      >
        <Input id="demo_url" name="demo_url" type="url" inputMode="url" placeholder="https://" defaultValue={demoUrl ?? ""} error={fieldError("demo_url")} hasHint />
      </Field>
      <StepFooter pending={pending} back={back} />
    </form>
  );
}
