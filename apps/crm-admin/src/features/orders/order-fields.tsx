import { FieldGroup, Input, Select } from "@social-crm/ui";
import { useI18n } from "@/i18n";
import { formatDay } from "../milestones/milestones";
import { fieldSpec, type OrderFormKey, type OrderFormSection, type OrderFormState } from "./order-form";

/** The boxes of some sections. `previous` is the round before: what has to be entered again is shown as a hint. */
export function OrderFields(props: {
  sections: OrderFormSection[];
  form: OrderFormState;
  previous?: OrderFormState | null;
  disabled: boolean;
  onChange: (key: OrderFormKey, value: string) => void;
}) {
  const { copy } = useI18n();
  const { form, previous } = props;

  return (
    <div className="space-y-5">
      {props.sections.map((section, index) => (
        <section key={section.title.en} className={index ? "border-t border-slate-200 pt-4" : ""}>
          <h3 className="text-[15px] font-bold text-slate-900">{copy(section.title)}</h3>
          <FieldGroup className="mt-2" columns={section.columns}>
            {section.keys.map((key) => {
              const spec = fieldSpec(key);
              const common = { label: copy(spec.label), value: form[key], disabled: props.disabled };
              if (spec.options) {
                return (
                  <Select key={key} {...common} onChange={(event) => props.onChange(key, event.target.value)}>
                    {key === "genderRequired" || key === "experienceRequired" ? null : <option value="">{copy({ en: "Not set", vi: "Chưa đặt" })}</option>}
                    {spec.options.map(([value, label]) => <option key={value} value={value}>{copy(label)}</option>)}
                  </Select>
                );
              }
              const before = spec.once && previous?.[key] && !form[key] ? (spec.kind === "date" ? formatDay(previous[key]) : previous[key]) : null;
              return (
                <Input
                  key={key}
                  {...common}
                  type={spec.kind === "number" || spec.kind === "date" ? spec.kind : "text"}
                  min={spec.kind === "number" ? 0 : undefined}
                  maxLength={spec.max}
                  hint={before ? copy({ en: `Previous round: ${before}`, vi: `Đợt trước: ${before}` }) : spec.hint && copy(spec.hint)}
                  onChange={(event) => props.onChange(key, event.target.value)}
                />
              );
            })}
          </FieldGroup>
        </section>
      ))}
    </div>
  );
}
