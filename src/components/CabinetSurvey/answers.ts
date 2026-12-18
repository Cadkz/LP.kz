/** Ответы анкеты слушателя в форме — те же имена, что у checkSurvey (src/domain/survey.mjs). */
export type Answers = {
  name: string
  company: string
  companyAddress: string
  position: string
  phone: string
  email: string
  expectations: string
  novelty: string
  level: string
  methods: string
  methodsOther: string
  tests: string
  testsOther: string
  skills: string
  prospects: string
  recommend: string
  programs: string
  wishes: string
  rateTrainer: number
  rateOrganization: number
  ratePlatform: number
  rateManager: number
  review: string
  publishOk: boolean
  videoOk: boolean
  socials: string
}

export type StepProps = {
  answers: Answers
  errors: Record<string, string>
  change: (patch: Partial<Answers>) => void
}

export function emptyAnswers(prefill: { name: string; phone: string; email: string }): Answers {
  return {
    ...prefill,
    company: '',
    companyAddress: '',
    position: '',
    expectations: '',
    novelty: '',
    level: '',
    methods: '',
    methodsOther: '',
    tests: '',
    testsOther: '',
    skills: '',
    prospects: '',
    recommend: '',
    programs: '',
    wishes: '',
    rateTrainer: 0,
    rateOrganization: 0,
    ratePlatform: 0,
    rateManager: 0,
    review: '',
    publishOk: false,
    videoOk: false,
    socials: '',
  }
}
