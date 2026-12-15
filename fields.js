// Shared by the options page and the content script.
// t: 'text' (default) | 'long' | 'yn' (Yes/No) | 'eeo' (optional self-ID)
const PROFILE_FIELDS = [
  { g: 'Contact', k: 'firstName', l: 'First name' },
  { g: 'Contact', k: 'lastName', l: 'Last name' },
  { g: 'Contact', k: 'preferredName', l: 'Preferred name' },
  { g: 'Contact', k: 'email', l: 'Email' },
  { g: 'Contact', k: 'phone', l: 'Phone' },
  { g: 'Contact', k: 'phoneCode', l: 'Phone country code (e.g. +1 United States)' },
  { g: 'Contact', k: 'address', l: 'Street address' },
  { g: 'Contact', k: 'city', l: 'City' },
  { g: 'Contact', k: 'state', l: 'State / Province' },
  { g: 'Contact', k: 'zip', l: 'ZIP / Postal code' },
  { g: 'Contact', k: 'country', l: 'Country' },

  { g: 'Links', k: 'linkedin', l: 'LinkedIn URL' },
  { g: 'Links', k: 'github', l: 'GitHub URL' },
  { g: 'Links', k: 'portfolio', l: 'Portfolio / website' },

  { g: 'Work', k: 'currentCompany', l: 'Current / most recent company' },
  { g: 'Work', k: 'currentTitle', l: 'Current / most recent title' },
  { g: 'Work', k: 'yearsExperience', l: 'Years of experience' },
  { g: 'Work', k: 'salary', l: 'Salary expectation' },
  { g: 'Work', k: 'startDate', l: 'Earliest start date / notice period' },
  { g: 'Work', k: 'hearAbout', l: 'How did you hear about us? (default answer)' },

  { g: 'Education', k: 'school', l: 'School' },
  { g: 'Education', k: 'degree', l: 'Degree (e.g. Master of Science)' },
  { g: 'Education', k: 'major', l: 'Field of study' },
  { g: 'Education', k: 'gradYear', l: 'Graduation year' },

  { g: 'Eligibility', k: 'authorized', l: 'Legally authorized to work?', t: 'yn' },
  { g: 'Eligibility', k: 'sponsorship', l: 'Require visa sponsorship?', t: 'yn' },
  { g: 'Eligibility', k: 'relocate', l: 'Willing to relocate?', t: 'yn' },

  { g: 'Optional self-identification (leave blank to skip; "Decline to self-identify" is supported)', k: 'gender', l: 'Gender', t: 'eeo' },
  { g: 'Optional self-identification (leave blank to skip; "Decline to self-identify" is supported)', k: 'race', l: 'Race / ethnicity', t: 'eeo' },
  { g: 'Optional self-identification (leave blank to skip; "Decline to self-identify" is supported)', k: 'veteran', l: 'Veteran status', t: 'eeo' },
  { g: 'Optional self-identification (leave blank to skip; "Decline to self-identify" is supported)', k: 'disability', l: 'Disability status', t: 'eeo' },
  { g: 'Optional self-identification (leave blank to skip; "Decline to self-identify" is supported)', k: 'lgbtq', l: 'LGBTQ+ community member? (any wording: LGBTQ+, LGBT2QIA+...)', t: 'eeo' },

  { g: 'Background for AI-drafted answers (only used if AI drafting is on)', k: 'background', l: 'Resume summary, key achievements, anything you want used in open-ended answers', t: 'long' }
];
