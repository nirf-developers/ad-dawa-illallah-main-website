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
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DistrictChoices } from "./choices";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  mosque_name: z.string().min(1, "Required"),
  village_locality_street: z.string().optional(),
  post_office: z.string().optional(),
  upazila: z.string().optional(),
  district: z.string().optional(),
  responsible_person_name: z.string().optional(),
  responsible_person_number: z.string().optional(),
  whatsapp_number: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  google_location: z.string().url().optional().or(z.literal("")),
});

type FormValues = z.infer<typeof formSchema>;

export function KhutbaForm() {
  const t = useTranslations("forms.khutba");
  const tV = useTranslations("forms.validation");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      mosque_name: "",
      village_locality_street: "",
      post_office: "",
      upazila: "",
      district: "",
      responsible_person_name: "",
      responsible_person_number: "",
      whatsapp_number: "",
      email: "",
      google_location: "",
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      const payload = {
        mosque_name: values.mosque_name,
        village_locality_street: values.village_locality_street || null,
        post_office: values.post_office || null,
        upazila: values.upazila || null,
        district: values.district || null,
        mosque_responsible_person_name: values.responsible_person_name || null,
        responsible_person_number: values.responsible_person_number || null,
        whatsapp_number: values.whatsapp_number || null,
        email: values.email || null,
        mosque_google_location_url: values.google_location || null,
      };
      await apiClient.post("/forms/khutba-registrations/", payload);
      toast.success(tV("success"));
      form.reset();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data?.detail || tV("error"));
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="mosque_name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("mosque_name")}</FormLabel>
              <FormControl>
                <Input placeholder={t("mosque_name")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="village_locality_street"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("village_locality_street")}</FormLabel>
              <FormControl>
                <Input placeholder={t("village_locality_street")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
          <FormField
            control={form.control}
            name="whatsapp_number"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("whatsapp_number")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("whatsapp_number")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("email")}</FormLabel>
              <FormControl>
                <Input type="email" placeholder={t("email")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="google_location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("google_location")}</FormLabel>
              <FormControl>
                <Input placeholder="https://..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("submit")}
        </Button>
      </form>
    </Form>
  );
}
