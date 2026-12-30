import React, { useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Navigate } from 'react-router-dom'
import Landing from './landing/Landing.jsx'
import Auth from './auth/Auth.jsx'
import Dashboard from './dashboard/Dashboard.jsx'
import Analytics from './dashboard/insights/Analytics.jsx'
import Report from './dashboard/insights/Report.jsx'
import Callback from './auth/Callback.jsx'
import Subscribe from './auth/Subscribe.jsx'
import ResetPassword from './auth/ResetPassword.jsx'
import SetupAccount from './auth/SetupAccount.jsx'
import LinkExpired from './auth/LinkExpired.jsx'
import ChangePassword from './auth/ChangePassword.jsx'
import { getResolvedTheme, applyTheme } from './theme'
import './App.css'
import './components/loading/LoadingScreen.css'
import DashboardLayout from './dashboard/layout/DashboardLayout.jsx'
import QuestionBank from './dashboard/question-bank/QuestionBank.jsx'
import CreateStudySet from './dashboard/question-bank/CreateStudySet.jsx'
import StudySets, { GroupStudySets } from './dashboard/question-bank/StudySets.jsx'
import Practice from './dashboard/practice/Practice.jsx'
import PracticeSetup from './dashboard/practice/PracticeSetup.jsx'
import GroupStudySetup from './dashboard/practice/GroupStudySetup.jsx'
import GroupPractice from './dashboard/practice/GroupPractice.jsx'
import GroupLeaderboard from './dashboard/practice/GroupLeaderboard.jsx'
import PracticeResults from './dashboard/practice/PracticeResults.jsx'
import Textbook from './dashboard/textbook/Textbook.jsx'
import TextbookTopic from './dashboard/textbook/TextbookTopic.jsx'
import TextbookSearch from './dashboard/textbook/TextbookSearch.jsx'
import Settings from './dashboard/Settings.jsx'
import ContactSupportPage from './dashboard/ContactSupportPage.jsx'
import Admin from './dashboard/admin/Admin.jsx'
import AdminQuestionEditorPage from './dashboard/admin/questions/AdminQuestionEditorPage.jsx'
import AdminQuestionImportReviewPage from './dashboard/admin/questions/AdminQuestionImportReview.jsx'
import AdminSummaryDetail from './dashboard/admin/summaries/AdminSummaryDetail.jsx'
import AdminSummaryQueue from './dashboard/admin/summaries/AdminSummaryQueue.jsx'
import AdminSummaryGaps from './dashboard/admin/summaries/AdminSummaryGaps.jsx'
import AdminSummaryAttention from './dashboard/admin/summaries/AdminSummaryAttention.jsx'
import AdminSummaryAttentionItem from './dashboard/admin/summaries/AdminSummaryAttentionItem.jsx'
import InstitutionDashboard from './dashboard/institution/InstitutionDashboard.jsx'
import OsceStations from './dashboard/osce/OsceStations.jsx'
import OsceStationLanding from './dashboard/osce/OsceStationLanding.jsx'
import OsceStationActive from './dashboard/osce/OsceStationActive.jsx'
import OsceGroupSetup from './dashboard/osce/OsceGroupSetup.jsx'
import OsceGroupResults from './dashboard/osce/OsceGroupResults.jsx'
import OsceAdminPanel from './dashboard/osce/OsceAdminPanel.jsx'
import OsceAdminStationEditor from './dashboard/osce/OsceAdminStationEditor.jsx'
import { flashcardsRoutes } from './dashboard/flashcardsRoutes.jsx'
import MockExams from './dashboard/mock-exams/MockExams.jsx'
import MockExamBegin from './dashboard/mock-exams/MockExamBegin.jsx'
import MockExamPractice from './dashboard/mock-exams/MockExamPractice.jsx'
import MockExamResults from './dashboard/mock-exams/MockExamResults.jsx'
import MockExamReview from './dashboard/mock-exams/MockExamReview.jsx'
import FeatureRoute from './featureFlags/FeatureRoute.jsx'
import PsaDashboard from './dashboard/psa/PsaDashboard.jsx'
import PsaSetup from './dashboard/psa/PsaSetup.jsx'
import PsaMocks from './dashboard/psa/PsaMocks.jsx'
import PsaSession from './dashboard/psa/PsaSession.jsx'
import PsaResults from './dashboard/psa/PsaResults.jsx'
import PsaAnalytics from './dashboard/psa/PsaAnalytics.jsx'
import PsaReviewRoute from './dashboard/psa-review/PsaReviewRoute.jsx'
import PsaReviewHome from './dashboard/psa-review/PsaReviewHome.jsx'
import PsaReviewQuestion from './dashboard/psa-review/PsaReviewQuestion.jsx'
import PsaItemEditorPage from './dashboard/admin/psa/editor/PsaItemEditorPage.jsx'
import PsaImportBatchPage from './dashboard/admin/psa/PsaImportBatchPage.jsx'

// Pages that already know how to read an auth link out of the URL themselves.
const AUTH_LANDING_PAGES = ['/auth/callback', '/auth/reset-password', '/auth/setup-account']

function HashRedirector() {
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search)
    const tokenHash = searchParams.get('token_hash')
    if (tokenHash) {
      const type = searchParams.get('type')
      if (type === 'recovery' && location.pathname !== '/auth/reset-password') {
        navigate(`/auth/reset-password${location.search}`, { replace: true })
      } else if (
        (type === 'invite' || type === 'magiclink') &&
        location.pathname !== '/auth/setup-account'
      ) {
        navigate(`/auth/setup-account${location.search}`, { replace: true })
      } else if (
        type !== 'recovery' &&
        type !== 'invite' &&
        type !== 'magiclink' &&
        !AUTH_LANDING_PAGES.includes(location.pathname)
      ) {
        navigate(`/auth/callback${location.search}`, { replace: true })
      }
      return
    }

    const hash = location.hash?.startsWith('#') ? location.hash.slice(1) : ''
    if (!hash) return
    const hashParams = new URLSearchParams(hash)

    // A dead link comes back as an error on whatever page Supabase lands on,
    // which is the home page. Send it somewhere that explains itself.
    if (hashParams.get('error') || hashParams.get('error_code')) {
      if (location.pathname !== '/auth/link-expired') {
        navigate(`/auth/link-expired${location.hash}`, { replace: true })
      }
      return
    }

    if (!hashParams.get('access_token')) return
    const type = hashParams.get('type')

    // Handle password reset links
    if (type === 'recovery' && location.pathname !== '/auth/reset-password') {
      navigate(`/auth/reset-password${location.hash}`, { replace: true })
    }
    // Handle invite links - redirect to setup account page
    else if (type === 'invite' && location.pathname !== '/auth/setup-account') {
      navigate(`/auth/setup-account${location.hash}`, { replace: true })
    }
    // Anything else signs in as usual, unless it landed on a page that was
    // asked for by name: a resent invite arrives as a magic link pointed at
    // the setup page, and must not be bounced away from it.
    else if (type !== 'recovery' && type !== 'invite' && !AUTH_LANDING_PAGES.includes(location.pathname)) {
      navigate(`/auth/callback${location.hash}`, { replace: true })
    }
  }, [location, navigate])
  return null
}

function ThemeWatcher() {
  const location = useLocation()
  useEffect(() => {
    applyTheme(getResolvedTheme())
  }, [location])
  return null
}

function App() {
  return (
    <BrowserRouter>
      <HashRedirector />
      <ThemeWatcher />
      {/* New routes must be added to ROUTE_PATTERNS in src/usage/routePattern.js */}
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth />} />
        <Route path="/auth/callback" element={<Callback />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />
        <Route path="/auth/setup-account" element={<SetupAccount />} />
        <Route path="/auth/link-expired" element={<LinkExpired />} />
        <Route path="/auth/change-password" element={<ChangePassword />} />
        <Route path="/subscribe" element={<Subscribe />} />
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<Dashboard />} />
          {/* Feature-flagged areas (specs/001 US11): FeatureRoute redirects to /dashboard?unavailable=<flag>
              when GET /me says the area is off for this user. Admin, settings and institution stay unwrapped. */}
          <Route element={<FeatureRoute flag="analytics" />}>
            <Route path="analytics" element={<Analytics />} />
            <Route element={<FeatureRoute flag="study_reports" />}>
              <Route path="analytics/report/:id" element={<Report />} />
            </Route>
          </Route>
          <Route element={<FeatureRoute flag="question_bank" />}>
            <Route path="question-bank" element={<QuestionBank />} />
            <Route path="question-bank/create-set" element={<CreateStudySet />} />
            <Route path="study-sets" element={<StudySets />} />
            <Route path="question-bank/setup" element={<PracticeSetup />} />
            <Route path="question-bank/practice" element={<Practice />} />
            <Route path="question-bank/results" element={<PracticeResults />} />
          </Route>
          <Route element={<FeatureRoute flag="group_study" />}>
            <Route path="group-study" element={<GroupStudySets />} />
            <Route path="question-bank/group_setup" element={<GroupStudySetup />} />
            <Route path="question-bank/group-practice" element={<GroupPractice />} />
            <Route path="question-bank/group-leaderboard" element={<GroupLeaderboard />} />
          </Route>
          <Route element={<FeatureRoute flag="mock_exams" />}>
            <Route path="mock-exams" element={<MockExams />} />
            <Route path="mock-exams/practice" element={<MockExamPractice />} />
            <Route path="mock-exams/results" element={<MockExamResults />} />
            <Route path="mock-exams/review" element={<MockExamReview />} />
            <Route path="mock-exams/:examId" element={<MockExamBegin />} />
          </Route>
          <Route element={<FeatureRoute flag="psa" />}>
            <Route path="psa" element={<PsaDashboard />} />
            <Route path="psa/setup" element={<PsaSetup />} />
            <Route path="psa/mocks" element={<PsaMocks />} />
            <Route path="psa/session/:sessionId" element={<PsaSession />} />
            <Route path="psa/session/:sessionId/results" element={<PsaResults />} />
            <Route path="psa/analytics" element={<PsaAnalytics />} />
          </Route>
          <Route element={<FeatureRoute flag="textbook" />}>
            <Route path="textbook" element={<Textbook />} />
            <Route path="textbook/search" element={<TextbookSearch />} />
            <Route path="textbook/specialty/:slug" element={<Textbook />} />
            <Route path="textbook/topic/:topicSlug" element={<TextbookTopic />} />
          </Route>
          <Route path="admin" element={<Admin />} />
          <Route path="admin/questions/new" element={<AdminQuestionEditorPage />} />
          <Route path="admin/questions/:questionId" element={<AdminQuestionEditorPage />} />
          <Route path="admin/question-imports/:batchId" element={<AdminQuestionImportReviewPage />} />
          <Route path="admin/summaries/queue" element={<AdminSummaryQueue />} />
          <Route path="admin/summaries/gaps" element={<AdminSummaryGaps />} />
          <Route path="admin/summaries/attention" element={<AdminSummaryAttention />} />
          <Route path="admin/summaries/attention/:itemId" element={<AdminSummaryAttentionItem />} />
          <Route path="admin/summaries/:summaryId" element={<AdminSummaryDetail />} />
          <Route path="institution" element={<InstitutionDashboard />} />
          <Route element={<FeatureRoute flag="flashcards" />}>{flashcardsRoutes()}</Route>
          <Route element={<FeatureRoute flag="osce" />}>
            <Route path="osce" element={<OsceStations />} />
            <Route path="osce/station/:slug" element={<OsceStationLanding />} />
            <Route path="osce/station/:slug/practice" element={<OsceStationActive />} />
            <Route path="osce/group" element={<OsceGroupSetup />} />
            <Route path="osce/group/:roomCode" element={<OsceGroupSetup />} />
            <Route path="osce/group/:roomCode/results" element={<OsceGroupResults />} />
          </Route>
          {/* PSA review: not behind FeatureRoute, reviewers check questions before launch. */}
          <Route element={<PsaReviewRoute />}>
            <Route path="psa-review" element={<PsaReviewHome />} />
            <Route path="psa-review/:versionId" element={<PsaReviewQuestion />} />
          </Route>
          {/* PSA admin: not behind FeatureRoute (FR-081); each page checks can_manage_psa. */}
          <Route path="admin/psa/items/new" element={<PsaItemEditorPage />} />
          <Route path="admin/psa/items/:itemId" element={<PsaItemEditorPage />} />
          <Route path="admin/psa/imports/:batchId" element={<PsaImportBatchPage />} />
          <Route path="admin/osce" element={<OsceAdminPanel />} />
          <Route path="admin/osce/station/:id" element={<OsceAdminStationEditor />} />
          <Route path="settings" element={<Settings />} />
          <Route path="settings/support" element={<ContactSupportPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
