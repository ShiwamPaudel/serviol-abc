import "server-only";

import { splitEmails } from "@/lib/email";
import { districtsOf, isProvince } from "@/lib/nepal";
import { normalizePhones } from "@/lib/sms";
import type { Customer } from "@/types/service";

const clean = (value: unknown, max = 200) => String(value ?? "").trim().slice(0, max);

/** Validates the institution form. Phone is required; emails are optional and may be several. */
export function parseCustomerInput(body: Partial<Customer>) {
  const name = clean(body.NameOfCustomer, 160);
  if (!name) return { error: "Institution name is required" } as const;

  const phones = normalizePhones(body.Phone);
  if (!phones.length) return { error: "Enter a valid 10-digit mobile number" } as const;

  const rawEmails = clean(body.Email, 1000);
  const emails = splitEmails(rawEmails);
  if (rawEmails && emails.length !== rawEmails.split(/[,;\s]+/).filter(Boolean).length) {
    return { error: "One of the email addresses is not valid" } as const;
  }

  const province = clean(body.Province, 80);
  const district = clean(body.District, 80);
  if (province && !isProvince(province)) return { error: "Choose a province from the list" } as const;
  if (district && !districtsOf(province).includes(district)) return { error: "Choose a district in the selected province" } as const;

  return {
    data: {
      NameOfCustomer: name,
      HospitalName: name,
      CustomerType: clean(body.CustomerType, 60),
      Address: clean(body.Address),
      District: district,
      Province: province,
      ContactPerson: clean(body.ContactPerson, 120),
      Phone: phones.join(", "),
      Email: emails.join(", "),
    },
  } as const;
}
