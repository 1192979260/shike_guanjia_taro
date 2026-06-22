export const hasCompletedOnboardingData = (childrenCount: number, classesCount: number): boolean =>
  childrenCount > 0 && classesCount > 0

export const shouldOpenHomePage = (onboardingDone: boolean, childrenCount: number, classesCount: number): boolean =>
  onboardingDone || hasCompletedOnboardingData(childrenCount, classesCount)
