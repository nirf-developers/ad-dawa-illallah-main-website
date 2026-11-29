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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DistrictChoices,
  ProfessionChoices,
  InterestedPersonChoices,
  CourseSourceChoices,
} from "./choices";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  mosque_name: z.string().min(1, "Required"),
  full_name_bangla: z.string().min(1, "Required"),
  full_name_english: z.string().min(1, "Required"),
  email: z.string().email("Invalid email"),
  mobile_number: z.string().min(1, "Required"),
  mosque_address: z.string().min(1, "Required"),
  upazila: z.string().min(1, "Required"),
  district: z.string().min(1, "Required"),
  profession: z.string().min(1, "Required"),
  interested_person: z.string().min(1, "Required"),
  course_source: z.string().min(1, "Required"),
});

type FormValues = z.infer<typeof formSchema>;

export function MosqueCourseForm() {
  const t = useTranslations("forms.mosque_course");
  const tV = useTranslations("forms.validation");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      mosque_name: "",
      full_name_bangla: "",
      full_name_english: "",
      email: "",
      mobile_number: "",
      mosque_address: "",
      upazila: "",
      district: "",
      profession: "",
      interested_person: "",
      course_source: "",
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      await apiClient.post("/forms/mosque-course-registrations/", values);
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
        <FormField
          control={form.control}
          name="mosque_address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("mosque_address")}</FormLabel>
              <FormControl>
                <Textarea placeholder={t("mosque_address")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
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
        <FormField
          control={form.control}
          name="profession"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("profession")}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={t("profession")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {ProfessionChoices.map((profession) => (
                    <SelectItem key={profession} value={profession}>
                      {profession}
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
          name="interested_person"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("interested_person")}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={t("interested_person")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {InterestedPersonChoices.map((choice) => (
                    <SelectItem key={choice} value={choice}>
                      {choice}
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
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("submit")}
        </Button>
      </form>
    </Form>
  );
}
