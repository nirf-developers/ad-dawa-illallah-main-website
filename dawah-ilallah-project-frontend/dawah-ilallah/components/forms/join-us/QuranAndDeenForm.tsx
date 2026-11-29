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
import { DistrictChoices, CourseSourceChoices } from "./choices";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  full_name_bangla: z.string().min(1, "Required"),
  full_name_english: z.string().min(1, "Required"),
  email: z.string().email("Invalid email"),
  mobile_number: z.string().min(1, "Required"),
  village_locality: z.string().min(1, "Required"),
  post_office: z.string().min(1, "Required"),
  upazila: z.string().min(1, "Required"),
  district: z.string().min(1, "Required"),
  date_of_birth: z.string().min(1, "Required"),
  current_age: z.number().int().min(1, "Required"),
  course_source: z.string().min(1, "Required"),
  photo: z.string().url().optional().or(z.literal("")),
});

type FormValues = z.infer<typeof formSchema>;

export function QuranAndDeenForm() {
  const t = useTranslations("forms.quran_deen");
  const tV = useTranslations("forms.validation");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      full_name_bangla: "",
      full_name_english: "",
      email: "",
      mobile_number: "",
      village_locality: "",
      post_office: "",
      upazila: "",
      district: "",
      date_of_birth: "",
      current_age: 0,
      course_source: "",
      photo: "",
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      const payload = {
        full_name_bangla: values.full_name_bangla,
        full_name_english: values.full_name_english,
        email: values.email,
        mobile_number: values.mobile_number,
        village_locality: values.village_locality,
        post_office: values.post_office,
        upazila: values.upazila,
        district: values.district,
        date_of_birth: values.date_of_birth || null,
        current_age: values.current_age,
        course_source: values.course_source,
        photo_url: values.photo || null,
      };
      await apiClient.post("/forms/quran-deen-course-registrations/", payload);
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="full_name_bangla"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("full_name_bangla")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("full_name_bangla")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="full_name_english"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("full_name_english")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("full_name_english")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            name="mobile_number"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("mobile_number")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("mobile_number")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="village_locality"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("village_locality")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("village_locality")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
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
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="date_of_birth"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("date_of_birth")}</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="current_age"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("current_age")}</FormLabel>
                <FormControl>
                  <Input 
                    type="number" 
                    {...field} 
                    onChange={(e) => field.onChange(e.target.value === "" ? "" : Number(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="course_source"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("course_source")}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={t("course_source")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {CourseSourceChoices.map((source) => (
                    <SelectItem key={source} value={source}>
                      {source}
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
          name="photo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("photo")}</FormLabel>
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
