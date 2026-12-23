import { selectCls } from "./ui";

const LANGUAGES: [string, string][] = [
  ["bg", "Български"],
  ["en", "English"],
  ["de", "Deutsch"],
  ["ro", "Română"],
  ["el", "Ελληνικά"],
];
const ZONES: [string, string][] = [
  ["Europe/Sofia", "София"],
  ["Europe/London", "Лондон"],
  ["Europe/Berlin", "Берлин"],
  ["Europe/Bucharest", "Букурещ"],
  ["Europe/Athens", "Атина"],
  ["America/New_York", "Ню Йорк"],
];

function Options({ list, value }: { list: [string, string][]; value: string }) {
  // A value set earlier that is not on the list stays as it is.
  const all = list.some(([v]) => v === value) ? list : [...list, [value, value] as [string, string]];
  return all.map(([v, label]) => (
    <option key={v} value={v}>
      {label}
    </option>
  ));
}

export function LanguageSelect({ value }: { value: string }) {
  return (
    <select name="language" defaultValue={value} className={`${selectCls} w-full`}>
      <Options list={LANGUAGES} value={value} />
    </select>
  );
}

export function TimezoneSelect({ value }: { value: string }) {
  return (
    <select name="timezone" defaultValue={value} className={`${selectCls} w-full`}>
      <Options list={ZONES} value={value} />
    </select>
  );
}
