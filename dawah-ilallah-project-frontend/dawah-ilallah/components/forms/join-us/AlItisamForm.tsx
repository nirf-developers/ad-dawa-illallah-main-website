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
import { DistrictChoices, DeliveryMediumChoices } from "./choices";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  your_name: z.string().min(1, "Required"),
  email: z.string().email("Invalid email"),
  mobile_number: z.string().min(1, "Required"),
  village_locality_institution: z.string().optional(),
  post: z.string().optional(),
  upazila: z.string().optional(),
  district: z.string().optional(),
  how_many_copies: z.number().int().min(1, "Required"),
  delivery_medium: z.string().min(1, "Required"),
});

type FormValues = z.infer<typeof formSchema>;

export function AlItisamForm() {
  const t = useTranslations("forms.al_itisam");
  const tV = useTranslations("forms.validation");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      your_name: "",
      email: "",
      mobile_number: "",
      village_locality_institution: "",
      post: "",
      upazila: "",
      district: "",
      how_many_copies: 1,
      delivery_medium: "",
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      await apiClient.post("/forms/al-itisam-registrations/", values);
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
          name="your_name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("your_name")}</FormLabel>
              <FormControl>
                <Input placeholder={t("your_name")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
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
          name="village_locality_institution"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("village_locality_institution")}</FormLabel>
              <FormControl>
                <Input placeholder={t("village_locality_institution")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="post"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("post")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("post")} {...field} />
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="how_many_copies"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("how_many_copies")}</FormLabel>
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
          <FormField
            control={form.control}
            name="delivery_medium"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("delivery_medium")}</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t("delivery_medium")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DeliveryMediumChoices.map((medium) => (
                      <SelectItem key={medium} value={medium}>
                        {medium}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("submit")}
        </Button>
      </form>
    </Form>
  );
}
