
export type Customer = {
  id: string;
  name: string;
  email: string;
  active?: boolean;
}

export type Card = {
  exp_month: number | string;
  exp_year: number | string;
  last4: string;
}

export type AccountData = {
  customer: Customer;
  card: Card;
};

export type LessonSession = {
  index: number;
  id: string;
  title: string;
  date: string;
  time: string;
  selected: string;
};

export type HeaderProps = {
  selected: string | null;
};

export type EcoNavLink = {
  name: string;
  url: string;
  selected: boolean;
};

export type EcoNavProps = {
  links: EcoNavLink[];
};