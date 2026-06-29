'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createTask, updateTaskStatus, deleteTask } from '@/app/actions/crm';

interface TaskManagerProps {
  initialTasks: any[];
  contacts: any[];
  deals: any[];
}

export default function TaskManager({ initialTasks, contacts, deals }: TaskManagerProps) {
  const router = useRouter();
  const [showAddTask, setShowAddTask] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  const [linkedType, setLinkedType] = useState<string>(''); // '', 'CONTACT', 'DEAL'
  const [error, setError] = useState<string | null>(null);

  // --- ACTIONS ---

  const handleCreateTask = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await createTask(formData);
    if (result.success) {
      setShowAddTask(false);
      setLinkedType('');
      router.refresh();
    } else {
      setError(result.error || 'Failed to create task');
    }
  };

  const handleToggleStatus = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'COMPLETED' ? 'TODO' : 'COMPLETED';
    const result = await updateTaskStatus(taskId, nextStatus);
    if (result.success) {
      router.refresh();
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (confirm('Are you sure you want to delete this task?')) {
      const result = await deleteTask(taskId);
      if (result.success) {
        router.refresh();
      }
    }
  };

  // --- FILTERS ---

  const filteredTasks = initialTasks.filter((task) => {
    const matchStatus = statusFilter === 'ALL' || task.status === statusFilter;
    const matchPriority = priorityFilter === 'ALL' || task.priority === priorityFilter;
    return matchStatus && matchPriority;
  });

  const getLinkedEntityName = (type: string | null, id: string | null) => {
    if (!type || !id) return null;
    if (type === 'CONTACT') {
      const c = contacts.find((contact) => contact.id === id);
      return c ? `Contact: ${c.firstName} ${c.lastName || ''}` : null;
    }
    if (type === 'DEAL') {
      const d = deals.find((deal) => deal.id === id);
      return d ? `Deal: ${d.title}` : null;
    }
    return null;
  };

  const isOverdue = (dueDateStr: string | null, status: string) => {
    if (!dueDateStr || status === 'COMPLETED') return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(dueDateStr) < today;
  };

  return (
    <div className="space-y-6">
      {/* Action panel & Filters */}
      <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4">
        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#0f111c] border border-slate-900 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500 cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Priority</label>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-[#0f111c] border border-slate-900 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500 cursor-pointer"
            >
              <option value="ALL">All Priorities</option>
              <option value="LOW">Low Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="HIGH">High Priority</option>
            </select>
          </div>
        </div>

        <button
          onClick={() => setShowAddTask(true)}
          className="py-2.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-sm transition-all shadow-md self-start lg:self-center cursor-pointer"
        >
          + Create Task
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Tasks listing grid */}
      <div className="glass-card rounded-2xl p-6">
        {filteredTasks.length === 0 ? (
          <div className="py-12 text-center text-slate-500">
            No active tasks matching your filter criteria. Click "Create Task" above to register a reminder.
          </div>
        ) : (
          <div className="divide-y divide-slate-900/60">
            {filteredTasks.map((task) => {
              const overdue = isOverdue(task.dueDate, task.status);
              const entityName = getLinkedEntityName(task.linkedEntityType, task.linkedEntityId);

              return (
                <div key={task.id} className="py-4 flex gap-4 items-start group animate-fadeIn">
                  {/* Status Toggle Checkbox */}
                  <div className="pt-1">
                    <input
                      type="checkbox"
                      checked={task.status === 'COMPLETED'}
                      onChange={() => handleToggleStatus(task.id, task.status)}
                      className="w-4 h-4 rounded border-slate-800 bg-[#0f111c] text-violet-600 focus:ring-violet-500 focus:ring-opacity-25 transition-all cursor-pointer"
                    />
                  </div>

                  {/* Task details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className={`font-semibold text-sm truncate max-w-[400px] ${
                        task.status === 'COMPLETED' ? 'text-slate-500 line-through' : 'text-white'
                      }`}>
                        {task.title}
                      </h3>
                      
                      {/* Priority Tag */}
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        task.priority === 'HIGH' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                        task.priority === 'MEDIUM' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-slate-800 text-slate-400'
                      }`}>
                        {task.priority}
                      </span>
                    </div>

                    {task.description && (
                      <p className="text-xs text-slate-400 leading-relaxed mb-2 max-w-xl">
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-x-4 gap-y-1 items-center text-[10px] text-slate-500">
                      {/* Due Date */}
                      {task.dueDate && (
                        <div className={`flex items-center gap-1.5 ${overdue ? 'text-red-400 font-semibold' : ''}`}>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span>
                            {overdue ? 'Overdue: ' : 'Due: '}
                            {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        </div>
                      )}

                      {/* Linked Entity */}
                      {entityName && (
                        <div className="flex items-center gap-1.5 text-violet-400/90 font-medium">
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                          </svg>
                          <span>{entityName}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Task Actions */}
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                      title="Delete Task"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* --- CREATE TASK MODAL DIALOG --- */}
      {showAddTask && (
        <div className="fixed inset-0 bg-[#000000]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass rounded-2xl border border-slate-800 p-6 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-slate-900 pb-4 mb-4">
              <h3 className="text-lg font-bold text-white">Create New Task</h3>
              <button onClick={() => { setShowAddTask(false); setLinkedType(''); }} className="text-slate-400 hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>
            
            <form onSubmit={handleCreateTask} className="space-y-4 overflow-y-auto flex-1 pr-1">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Task Title
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Follow up on proposal contract"
                  className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  name="description"
                  placeholder="Details about task requirements..."
                  rows={2}
                  className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    name="dueDate"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Priority
                  </label>
                  <select
                    name="priority"
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Link Opportunity
                  </label>
                  <select
                    name="linkedEntityType"
                    value={linkedType}
                    onChange={(e) => setLinkedType(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                  >
                    <option value="">No linkage</option>
                    <option value="CONTACT">Customer Contact</option>
                    <option value="DEAL">Sales Deal</option>
                  </select>
                </div>

                <div>
                  {linkedType === 'CONTACT' && (
                    <>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Select Contact
                      </label>
                      <select
                        name="linkedEntityId"
                        required
                        className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                      >
                        <option value="">Choose...</option>
                        {contacts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.firstName} {c.lastName}
                          </option>
                        ))}
                      </select>
                    </>
                  )}

                  {linkedType === 'DEAL' && (
                    <>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Select Deal
                      </label>
                      <select
                        name="linkedEntityId"
                        required
                        className="w-full px-3 py-2 bg-[#0f111c] border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-violet-500"
                      >
                        <option value="">Choose...</option>
                        {deals.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title} (${parseFloat(d.value).toLocaleString()})
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-900">
                <button
                  type="button"
                  onClick={() => { setShowAddTask(false); setLinkedType(''); }}
                  className="px-4 py-2 border border-slate-800 hover:bg-slate-900 text-slate-300 rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
