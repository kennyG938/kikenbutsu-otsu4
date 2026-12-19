import { useState } from 'react';
import questionsRaw from './data/questions.json';
import studyGuidesRaw from './data/studyGuides.json';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { SubjectStudy } from './components/SubjectStudy';
import { MockExam } from './components/MockExam';
import { WeakReview } from './components/WeakReview';
import { StudyHub } from './components/StudyHub';
import { useStudyStore } from './hooks/useStudyStore';
import {
  AppTab,
  Question,
  StudyGuideSection,
  StudyHubMode,
  SubjectId,
} from './types';

const questions = questionsRaw as Question[];
const studyGuides = studyGuidesRaw as StudyGuideSection[];

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: 'ホーム',
  'study-hub': '要点・計算',
  'subject-study': '科目別学習',
  'mock-exam': '模擬試験',
  'weak-review': '苦手復習',
};

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [studyHubMode, setStudyHubMode] = useState<StudyHubMode>('guide');
  const [pendingSubject, setPendingSubject] = useState<SubjectId | null>(null);
  const [pendingGuideForPractice, setPendingGuideForPractice] = useState<string | null>(null);
  const [pendingGuideForReading, setPendingGuideForReading] = useState<string | null>(null);

  const store = useStudyStore(questions);
  const guidesCompletedCount = studyGuides.filter(
    (g) => store.data.completedGuides[g.id]
  ).length;

  const handleTabChange = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenStudyHub = (mode: StudyHubMode) => {
    setStudyHubMode(mode);
    handleTabChange('study-hub');
  };

  const handlePracticeSubject = (subject: SubjectId) => {
    setPendingGuideForPractice(null);
    setPendingSubject(subject);
    handleTabChange('subject-study');
  };

  const handlePracticeGuide = (guideId: string) => {
    setPendingSubject(null);
    setPendingGuideForPractice(guideId);
    handleTabChange('subject-study');
  };

  const handleOpenGuide = (guideId: string) => {
    setStudyHubMode('guide');
    setPendingGuideForReading(guideId);
    handleTabChange('study-hub');
  };

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={handleTabChange}
      weakCount={store.weakIds.length}
      title={TAB_TITLES[activeTab]}
      syncStatus={store.syncStatus}
      syncError={store.syncError}
      onSyncNow={() => void store.syncNow()}
    >
      {activeTab === 'dashboard' && (
        <Dashboard
          subjectStats={store.subjectStats}
          totalAttempts={store.totalAttempts}
          overallAccuracy={store.overallAccuracy}
          totalQuestionsCount={store.totalQuestionsCount}
          answeredUniqueCount={store.answeredUniqueCount}
          masteredCount={store.masteredCount}
          masteredRate={store.masteredRate}
          latestMockExam={store.latestMockExam}
          weakCount={store.weakIds.length}
          wrongCount={store.wrongIds.length}
          bookmarkedCount={store.bookmarkedIds.length}
          guidesCompletedCount={guidesCompletedCount}
          guidesTotalCount={studyGuides.length}
          onNavigate={handleTabChange}
          onOpenStudyHub={handleOpenStudyHub}
          onResetAll={store.resetAllData}
        />
      )}

      {activeTab === 'study-hub' && (
        <StudyHub
          guides={studyGuides}
          questions={questions}
          completedGuides={store.data.completedGuides}
          onToggleGuideCompleted={store.toggleGuideCompleted}
          redSheetConfigs={store.data.redSheetConfigs}
          onUpdateRedSheetConfig={store.updateRedSheetConfig}
          aiQaHistory={store.data.aiQaHistory}
          onAddAiQaEntry={store.addAiQaEntry}
          onDeleteAiQaEntry={store.deleteAiQaEntry}
          mode={studyHubMode}
          onModeChange={setStudyHubMode}
          onPracticeSubject={handlePracticeSubject}
          onPracticeGuide={handlePracticeGuide}
          initialGuideId={pendingGuideForReading}
          onClearInitialGuide={() => setPendingGuideForReading(null)}
        />
      )}

      {activeTab === 'subject-study' && (
        <SubjectStudy
          questions={questions}
          guides={studyGuides}
          subjectStats={store.subjectStats}
          records={store.data.records}
          bookmarks={store.data.bookmarks}
          memos={store.data.memos}
          aiQaHistory={store.data.aiQaHistory}
          onAddAiQaEntry={store.addAiQaEntry}
          onDeleteAiQaEntry={store.deleteAiQaEntry}
          initialSubject={pendingSubject}
          onClearInitialSubject={() => setPendingSubject(null)}
          initialGuideId={pendingGuideForPractice}
          onClearInitialGuide={() => setPendingGuideForPractice(null)}
          onOpenGuide={handleOpenGuide}
          onRecordAnswer={store.recordAnswer}
          onToggleBookmark={store.toggleBookmark}
          onSaveMemo={store.saveMemo}
        />
      )}

      {activeTab === 'mock-exam' && (
        <MockExam
          questions={questions}
          bookmarks={store.data.bookmarks}
          records={store.data.records}
          recentMockQuestionIds={store.data.recentMockQuestionIds}
          examCount={store.data.mockExams.length}
          onRecordAnswer={store.recordAnswer}
          onToggleBookmark={store.toggleBookmark}
          onSaveResult={store.addMockExamResult}
        />
      )}

      {activeTab === 'weak-review' && (
        <WeakReview
          questions={questions}
          guides={studyGuides}
          wrongIds={store.wrongIds}
          bookmarkedIds={store.bookmarkedIds}
          bookmarks={store.data.bookmarks}
          memos={store.data.memos}
          aiQaHistory={store.data.aiQaHistory}
          onAddAiQaEntry={store.addAiQaEntry}
          onDeleteAiQaEntry={store.deleteAiQaEntry}
          onRecordAnswer={store.recordAnswer}
          onToggleBookmark={store.toggleBookmark}
          onSaveMemo={store.saveMemo}
          onOpenGuide={handleOpenGuide}
          onNavigate={handleTabChange}
        />
      )}
    </Layout>
  );
}

export default App;
