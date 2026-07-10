import { describe, expect, it, vi } from 'vitest'
import { lessonChangeService } from '@/services/lesson-change-service'

const apiClientMocks = vi.hoisted(() => ({
  post: vi.fn()
}))

vi.mock('@/services/api-client', () => ({
  apiClient: {
    post: apiClientMocks.post
  }
}))

describe('lesson change service', () => {
  it('posts lesson postponement requests to the contract endpoint', async () => {
    apiClientMocks.post.mockResolvedValueOnce({
      id: 'change-1',
      lessonId: 'lesson-1',
      classId: 'class-1',
      childId: 'child-1',
      type: 'postpone',
      status: 'active',
      createdAt: '2026-06-18T09:00:00.000'
    })

    await lessonChangeService.postponeLesson('lesson-1', {
      reason: '孩子原因',
      description: '今天跳过'
    })

    expect(apiClientMocks.post).toHaveBeenCalledWith('/api/lessons/lesson-1/postpone', {
      reason: '孩子原因',
      description: '今天跳过'
    })
  })
})
