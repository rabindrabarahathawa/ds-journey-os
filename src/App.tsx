import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { StoreProvider } from './lib/store'
import Dashboard from './pages/Dashboard'
import DegreePage from './pages/Degree'
import { CurriculumPage, TrackDetailPage } from './pages/Curriculum'
import { CourseDetailPage, CoursesPage } from './pages/Courses'
import RoadmapPage from './pages/Roadmap'
import ProjectsPage from './pages/Projects'
import SkillsPage from './pages/Skills'
import PlannerPage from './pages/Planner'
import FocusPage from './pages/Focus'
import NotesPage from './pages/Notes'
import RevisionPage from './pages/Revision'
import AssessmentsPage from './pages/Assessments'
import ExamPage from './pages/Exam'
import CareerPage from './pages/Career'
import AnalyticsPage from './pages/Analytics'
import AssistantPage from './pages/Assistant'
import SettingsPage from './pages/Settings'

/**
 * HashRouter is used deliberately: Cloudflare Pages serves this as a static
 * SPA and hash routing works with zero server rewrite config, while
 * public/_redirects also provides the SPA fallback for clean URLs.
 * Swap to BrowserRouter if you prefer clean URLs only (fallback is configured).
 */
export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="degree" element={<DegreePage />} />
            <Route path="curriculum" element={<CurriculumPage />} />
            <Route path="curriculum/:trackId" element={<TrackDetailRoute />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/:courseId" element={<CourseDetailPage />} />
            <Route path="roadmap" element={<RoadmapPage />} />
            <Route path="ai-engineering" element={<TrackDetailRoute fixed="F" />} />
            <Route path="data-science" element={<TrackDetailRoute fixed="C" />} />
            <Route path="mathematics" element={<TrackDetailRoute fixed="B" />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="skills" element={<SkillsPage />} />
            <Route path="planner" element={<PlannerPage />} />
            <Route path="focus" element={<FocusPage />} />
            <Route path="notes" element={<NotesPage />} />
            <Route path="revision" element={<RevisionPage />} />
            <Route path="assessments" element={<AssessmentsPage />} />
            <Route path="exam/:kind/:id" element={<ExamPage />} />
            <Route path="career" element={<CareerPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
  )
}

import { useParams } from 'react-router-dom'

function TrackDetailRoute({ fixed }: { fixed?: string }) {
  const { trackId } = useParams()
  return <TrackDetailPage trackId={fixed ?? trackId ?? 'A'} />
}
