"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useTranslations } from "next-intl";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  DistrictChoices,
  ProgramTypeChoices,
  ProgramTimeChoices,
  YesNoChoices,
  ProgramFundCollectionChoices,
  SpeakerChoices,
} from "./choices";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  responsible_person_name: z.string().min(1, "Required"),
  field_name: z.string().optional(),
  village: z.string().optional(),
  post_office: z.string().optional(),
  postal_code: z.string().optional(),
  upazila: z.string().optional(),
  division: z.string().optional(),
  reference_person_name: z.string().optional(),
  responsible_person_number: z.string().optional(),
  program_type: z.string().optional(),
  district: z.string().optional(),
  program_probable_date: z.string().optional(),
  venue_google_location_url: z.string().url().optional().or(z.literal("")),
  program_fund_collection: z.array(z.string()),
  speakers: z.array(z.string()).min(1, "Required"),
  program_time: z.string().optional(),
  participated_quran_deen_course: z.string().optional(),
  mosque_has_maktab: z.string().optional(),
  attend_salafi_conferences: z.string().optional(),
  subscriber_al_itisam: z.string().optional(),
  affiliated_jamiah_salafiyyah: z.string().optional(),
  participated_3day_madrasa: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function ProgramForm() {
  const t = useTranslations("forms.program");
  const tV = useTranslations("forms.validation");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      responsible_person_name: "",
      field_name: "",
      village: "",
      post_office: "",
      postal_code: "",
      upazila: "",
      division: "",
      reference_person_name: "",
      responsible_person_number: "",
      program_type: "",
      district: "",
      program_probable_date: "",
      venue_google_location_url: "",
      program_fund_collection: [],
      speakers: [],
      program_time: "",
      participated_quran_deen_course: "",
      mosque_has_maktab: "",
      attend_salafi_conferences: "",
      subscriber_al_itisam: "",
      affiliated_jamiah_salafiyyah: "",
      participated_3day_madrasa: "",
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      const payload = {
        responsible_person_name: values.responsible_person_name,
        field_name: values.field_name || null,
        village: values.village || null,
        post_office: values.post_office || null,
        postal_code: values.postal_code || null,
        upazila: values.upazila || null,
        division: values.division || null,
        reference_person_name: values.reference_person_name || null,
        responsible_person_number: values.responsible_person_number || null,
        program_type: values.program_type || null,
        district: values.district || null,
        program_probable_date: values.program_probable_date || null,
        venue_google_location_url: values.venue_google_location_url || null,
        program_fund_collection: values.program_fund_collection,
        speakers: values.speakers,
        program_time: values.program_time || null,
        participated_quran_deen_course: values.participated_quran_deen_course || null,
        mosque_has_maktab: values.mosque_has_maktab || null,
        attend_salafi_conferences: values.attend_salafi_conferences || null,
        subscriber_al_itisam: values.subscriber_al_itisam || null,
        affiliated_jamiah_salafiyyah: values.affiliated_jamiah_salafiyyah || null,
        participated_3day_madrasa: values.participated_3day_madrasa || null,
      };
      await apiClient.post("/forms/program-registrations/", payload);
      toast.success(tV("success"));
      form.reset();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data?.detail || tV("error"));
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="responsible_person_name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("responsible_person_name")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("responsible_person_name")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="responsible_person_number"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("responsible_person_number")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("responsible_person_number")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="field_name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("field_name")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("field_name")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="village"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("village")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("village")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="post_office"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("post_office")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("post_office")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="postal_code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("postal_code")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("postal_code")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="upazila"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("upazila")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("upazila")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="district"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("district")}</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t("district")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DistrictChoices.map((district) => (
                      <SelectItem key={district} value={district}>
                        {district}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="division"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("division")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("division")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="program_type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("program_type")}</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t("program_type")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ProgramTypeChoices.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="program_probable_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("program_date")}</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="program_fund_collection"
          render={() => (
            <FormItem>
              <div className="mb-4">
                <FormLabel className="text-base">{t("fund_collection")}</FormLabel>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ProgramFundCollectionChoices.map((item) => (
                  <FormField
                    key={item}
                    control={form.control}
                    name="program_fund_collection"
                    render={({ field }) => {
                      return (
                        <FormItem
                          key={item}
                          className="flex flex-row items-start space-x-3 space-y-0"
                        >
                          <FormControl>
                            <Checkbox
                              checked={field.value?.includes(item)}
                              onCheckedChange={(checked) => {
                                return checked
                                  ? field.onChange([...field.value, item])
                                  : field.onChange(
                                      field.value?.filter(
                                        (value) => value !== item
                                      )
                                    );
                              }}
                            />
                          </FormControl>
                          <FormLabel className="font-normal">
                            {item}
                          </FormLabel>
                        </FormItem>
                      );
                    }}
                  />
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="speakers"
          render={() => (
            <FormItem>
              <div className="mb-4">
                <FormLabel className="text-base">{t("speakers")}</FormLabel>
                <FormDescription>
                  Select at least one speaker.
                </FormDescription>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {SpeakerChoices.map((item) => (
                  <FormField
                    key={item}
                    control={form.control}
                    name="speakers"
                    render={({ field }) => {
                      return (
                        <FormItem
                          key={item}
                          className="flex flex-row items-start space-x-3 space-y-0"
                        >
                          <FormControl>
                            <Checkbox
                              checked={field.value?.includes(item)}
                              onCheckedChange={(checked) => {
                                return checked
                                  ? field.onChange([...field.value, item])
                                  : field.onChange(
                                      field.value?.filter(
                                        (value) => value !== item
                                      )
                                    );
                              }}
                            />
                          </FormControl>
                          <FormLabel className="font-normal">
                            {item}
                          </FormLabel>
                        </FormItem>
                      );
                    }}
                  />
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="program_time"
          render={({ field }) => (
            <FormItem className="space-y-3">
              <FormLabel>{t("program_time")}</FormLabel>
              <FormControl>
                <RadioGroup
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  className="flex flex-wrap gap-4"
                >
                  {ProgramTimeChoices.map((time) => (
                    <FormItem key={time} className="flex items-center space-x-2 space-y-0">
                      <FormControl>
                        <RadioGroupItem value={time} />
                      </FormControl>
                      <FormLabel className="font-normal">
                        {time}
                      </FormLabel>
                    </FormItem>
                  ))}
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-4 border-t pt-4">
          <h3 className="font-medium text-lg">Additional Information</h3>
          <div className="grid grid-cols-1 gap-4">
             {(["participated_quran_deen_course", "mosque_has_maktab", "attend_salafi_conferences", "subscriber_al_itisam", "affiliated_jamiah_salafiyyah", "participated_3day_madrasa"] as const).map((name) => (
                <FormField
                  key={name}
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-sm">{t(name === "participated_quran_deen_course" ? "participated_quran_course" : name === "mosque_has_maktab" ? "has_maktab" : name)}</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex gap-4"
                        >
                          {YesNoChoices.map((choice) => (
                            <FormItem key={choice} className="flex items-center space-x-2 space-y-0">
                              <FormControl>
                                <RadioGroupItem value={choice} />
                              </FormControl>
                              <FormLabel className="font-normal text-xs">
                                {choice}
                              </FormLabel>
                            </FormItem>
                          ))}
                        </RadioGroup>
                      </FormControl>
                    </FormItem>
                  )}
                />
             ))}
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("submit")}
        </Button>
      </form>
    </Form>
  );
}
