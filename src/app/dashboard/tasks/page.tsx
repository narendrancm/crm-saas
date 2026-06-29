import React from 'react';
import { getTasks, getContacts, getDeals } from '@/app/actions/crm';
import TaskManager from './TaskManager';

export default async function TasksPage() {
  const [tasksRes, contactsRes, dealsRes] = await Promise.all([
    getTasks(),
    getContacts(),
    getDeals(),
  ]);

  const tasksList = tasksRes.success ? (tasksRes.data || []) : [];
  const contactsList = contactsRes.success ? (contactsRes.data || []) : [];
  const dealsList = dealsRes.success ? (dealsRes.data || []) : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight text-white">Tasks & Reminders</h1>
        <p className="text-slate-400 mt-2">
          Manage your schedule, assign action items, and link follow-ups to contacts or deals.
        </p>
      </div>

      <TaskManager
        initialTasks={tasksList}
        contacts={contactsList}
        deals={dealsList}
      />
    </div>
  );
}
