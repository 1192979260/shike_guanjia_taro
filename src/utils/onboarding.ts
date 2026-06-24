export const hasCompletedOnboardingData = (childrenCount: number, classesCount: number): boolean =>
  childrenCount > 0 && classesCount > 0

export const shouldOpenHomePage = (childrenCount: number): boolean =>
  childrenCount > 0

export const routeAfterLoginUrl = (childrenCount: number): string =>
  shouldOpenHomePage(childrenCount) ? '/pages/home/index' : '/pages/add-child/index?from=login'
