'use client';

import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { ResumeData } from '@/types/resume';
import { Plus, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useEffect, useRef } from 'react';
import SectionStats from './SectionStats';
import CollapsibleSection from './CollapsibleSection';
import RichTextEditor from './RichTextEditor';
import StringListEditor from './StringListEditor';

interface ResumeFormProps {
  defaultValues: ResumeData;
  onChange: (data: ResumeData) => void;
  /**
   * Increment to pull new values in from outside — undo, redo, a bulk edit.
   * The form owns its fields once mounted, so without an explicit signal it
   * would keep editing a stale copy and write it back over the change.
   */
  resetToken?: number;
}

export default function ResumeForm({ defaultValues, onChange, resetToken = 0 }: ResumeFormProps) {
  const { register, control, watch, reset } = useForm<ResumeData>({ defaultValues });

  const values = watch();

  // Skip the reset that would otherwise fire on mount, since the form was just
  // constructed from these exact values.
  const lastResetToken = useRef(resetToken);

  /**
   * Set while a programmatic reset is in flight.
   *
   * `reset()` makes react-hook-form replay its new values through the same
   * subscription that reports user edits, and useFieldArray's own compaction
   * means the replayed shape does not always match what was passed in. Those
   * echoes are not edits: reporting them turned a single undo into a dozen new
   * timeline entries.
   */
  const isResetting = useRef(false);

  useEffect(() => {
    if (resetToken === lastResetToken.current) return;
    lastResetToken.current = resetToken;

    isResetting.current = true;
    reset(defaultValues);
    // Cleared after the reset's synchronous and microtask-queued events settle.
    const timer = setTimeout(() => {
      isResetting.current = false;
    }, 0);
    return () => clearTimeout(timer);
  }, [resetToken, defaultValues, reset]);

  useEffect(() => {
    // react-hook-form keeps its values outside React state and exposes them
    // through this subscription. The lint rule cannot see that, and there is no
    // React-native equivalent short of making every field controlled.
    // eslint-disable-next-line react-hooks/incompatible-library
    const subscription = watch((value, { type }) => {
      // Only user edits propagate. watch also fires as each field registers on
      // mount — around sixty times for a populated resume — and again for the
      // programmatic reset() below. Forwarding those pushed a stack of
      // meaningless undo entries before any typing, and made every undo
      // immediately record itself as a new change.
      if (type !== 'change' || isResetting.current) return;
      onChange(value as ResumeData);
    });
    return () => subscription.unsubscribe();
  }, [watch, onChange]);

  const { fields: workFields, append: appendWork, remove: removeWork } = useFieldArray({
    control,
    name: 'work',
  });

  const { fields: eduFields, append: appendEdu, remove: removeEdu } = useFieldArray({
    control,
    name: 'education',
  });

  const { fields: skillFields, append: appendSkill, remove: removeSkill } = useFieldArray({
    control,
    name: 'skills',
  });

  const { fields: projectFields, append: appendProject, remove: removeProject } = useFieldArray({
    control,
    name: 'projects',
  });

  const inputClass =
    'w-full p-2 border border-gray-300 rounded bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none';

  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-8 p-6 text-gray-900">
      <CollapsibleSection
        title="Basics"
        icon={<span className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white text-sm">👤</span>}
        gradient="from-blue-500 to-purple-500"
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Name</label>
            <input {...register('basics.name')} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input {...register('basics.email')} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Phone</label>
            <input {...register('basics.phone')} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Location</label>
            <input {...register('basics.location')} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">LinkedIn URL</label>
            <input {...register('basics.url')} placeholder="linkedin.com/in/username" className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">GitHub URL</label>
            {/*
              A hidden <input value="GitHub"> alongside register() never set the
              network name — register supplies its own value and overrides the
              attribute. Controller with a default does set it.
            */}
            <Controller
              name="basics.profiles.0.url"
              control={control}
              render={({ field }) => (
                <input
                  {...field}
                  value={field.value || ''}
                  placeholder="github.com/username"
                  className={inputClass}
                />
              )}
            />
            <Controller
              name="basics.profiles.0.network"
              control={control}
              defaultValue="GitHub"
              render={({ field }) => <input type="hidden" {...field} value={field.value || 'GitHub'} />}
            />
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Experience"
        icon={<span className="w-8 h-8 bg-gradient-to-br from-green-500 to-teal-600 rounded-lg flex items-center justify-center text-white text-sm">💼</span>}
        gradient="from-green-500 to-teal-500"
        delay="0.1s"
        defaultOpen={true}
      >
        <button
          type="button"
          onClick={() => appendWork({ id: uuidv4(), company: '', position: '', startDate: '', summary: '', highlights: [] })}
          className="flex items-center gap-2 text-sm bg-gradient-to-r from-green-500 to-teal-600 text-white px-4 py-2 rounded-lg font-medium shadow-md hover:shadow-lg transition-all duration-200 mb-4"
        >
          <Plus size={16} /> Add Work
        </button>
        <div className="space-y-6">
          {workFields.map((field, index) => (
            <div key={field.id} className="p-5 border-2 border-gray-200 rounded-xl bg-gradient-to-br from-white to-gray-50 relative group hover:border-green-400 hover:shadow-lg transition-all duration-300">
              <button
                type="button"
                onClick={() => removeWork(index)}
                aria-label="Remove this role"
                className="absolute top-3 right-3 text-gray-400 hover:text-red-500 transition-all duration-200 p-1 rounded-lg hover:bg-red-50"
              >
                <Trash2 size={18} />
              </button>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input {...register(`work.${index}.company`)} placeholder="Company" className={inputClass} />
                <input {...register(`work.${index}.position`)} placeholder="Position" className={inputClass} />
                <input {...register(`work.${index}.startDate`)} placeholder="Start Date" className={inputClass} />
                <input {...register(`work.${index}.endDate`)} placeholder="End Date" className={inputClass} />
                <input {...register(`work.${index}.location`)} placeholder="Location" className={`md:col-span-2 ${inputClass}`} />
                <div className="md:col-span-2">
                  <StringListEditor
                    control={control}
                    name={`work.${index}.highlights`}
                    label="Highlights"
                    addLabel="Add highlight"
                    placeholder="Key achievement or responsibility…"
                    variant="rich"
                    maxLength={300}
                    emptyHint="No highlights yet — add the achievements you want on the page."
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Education"
        icon={<span className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-600 rounded-lg flex items-center justify-center text-white text-sm">🎓</span>}
        gradient="from-purple-500 to-pink-500"
        delay="0.2s"
        defaultOpen={true}
      >
        <button
          type="button"
          onClick={() => appendEdu({ id: uuidv4(), institution: '', area: '', studyType: '', startDate: '' })}
          className="flex items-center gap-2 text-sm bg-gradient-to-r from-purple-500 to-pink-600 text-white px-4 py-2 rounded-lg font-medium shadow-md hover:shadow-lg transition-all duration-200 mb-4"
        >
          <Plus size={16} /> Add Education
        </button>
        <div className="space-y-6">
          {eduFields.map((field, index) => (
            <div key={field.id} className="p-5 border-2 border-gray-200 rounded-xl bg-gradient-to-br from-white to-gray-50 relative group hover:border-purple-400 hover:shadow-lg transition-all duration-300">
              <button
                type="button"
                onClick={() => removeEdu(index)}
                aria-label="Remove this qualification"
                className="absolute top-3 right-3 text-gray-400 hover:text-red-500 transition-all duration-200 p-1 rounded-lg hover:bg-red-50"
              >
                <Trash2 size={18} />
              </button>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input {...register(`education.${index}.institution`)} placeholder="Institution" className={inputClass} />
                <input {...register(`education.${index}.area`)} placeholder="Area of Study" className={inputClass} />
                <input {...register(`education.${index}.studyType`)} placeholder="Degree" className={inputClass} />
                <input {...register(`education.${index}.score`)} placeholder="GPA or grade" className={inputClass} />
                <input {...register(`education.${index}.startDate`)} placeholder="Start Date" className={inputClass} />
                <input {...register(`education.${index}.endDate`)} placeholder="End Date" className={inputClass} />
                <div className="md:col-span-2">
                  <StringListEditor
                    control={control}
                    name={`education.${index}.courses`}
                    label="Relevant coursework"
                    addLabel="Add course"
                    placeholder="Course name"
                    emptyHint="Optional — listed under the qualification when present."
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Projects"
        icon={<span className="w-8 h-8 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg flex items-center justify-center text-white text-sm">🚀</span>}
        gradient="from-orange-500 to-red-500"
        delay="0.3s"
        defaultOpen={false}
      >
        <button
          type="button"
          onClick={() => appendProject({ name: '', description: '' })}
          className="flex items-center gap-2 text-sm bg-gradient-to-r from-orange-500 to-red-600 text-white px-4 py-2 rounded-lg font-medium shadow-md hover:shadow-lg transition-all duration-200 mb-4"
        >
          <Plus size={16} /> Add Project
        </button>
        <div className="space-y-4">
          {projectFields.map((field, index) => (
            <div key={field.id} className="p-5 border-2 border-gray-200 rounded-xl bg-gradient-to-br from-white to-gray-50 relative group hover:border-orange-400 hover:shadow-lg transition-all duration-300">
              <button
                type="button"
                onClick={() => removeProject(index)}
                aria-label="Remove this project"
                className="absolute top-3 right-3 text-gray-400 hover:text-red-500 transition-all duration-200 p-1 rounded-lg hover:bg-red-50"
              >
                <Trash2 size={18} />
              </button>
              <div className="space-y-2">
                <input {...register(`projects.${index}.name`)} placeholder="Project Name" className={inputClass} />
                <Controller
                  name={`projects.${index}.description`}
                  control={control}
                  render={({ field: item }) => (
                    <RichTextEditor
                      value={item.value || ''}
                      onChange={item.onChange}
                      placeholder="Describe the project, technologies used, and outcomes…"
                      maxLength={400}
                    />
                  )}
                />
                <SectionStats text={values.projects?.[index]?.description || ''} />
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Skills"
        icon={<span className="w-8 h-8 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center text-white text-sm">⚡</span>}
        gradient="from-cyan-500 to-blue-500"
        delay="0.4s"
        defaultOpen={false}
      >
        <button
          type="button"
          onClick={() => appendSkill({ name: '', keywords: [] })}
          className="flex items-center gap-2 text-sm bg-gradient-to-r from-cyan-500 to-blue-600 text-white px-4 py-2 rounded-lg font-medium shadow-md hover:shadow-lg transition-all duration-200 mb-4"
        >
          <Plus size={16} /> Add Skill Category
        </button>
        <div className="space-y-4">
          {skillFields.map((field, index) => (
            <div key={field.id} className="p-4 border-2 border-gray-200 rounded-xl bg-white relative hover:border-cyan-400 transition-all duration-300">
              <button
                type="button"
                onClick={() => removeSkill(index)}
                aria-label="Remove this skill category"
                className="absolute top-3 right-3 text-gray-400 hover:text-red-500 p-1 rounded-lg hover:bg-red-50 transition-colors"
              >
                <Trash2 size={16} />
              </button>
              <input
                {...register(`skills.${index}.name`)}
                placeholder="Category — Languages, Frameworks, Tools…"
                className={`${inputClass} mb-3 pr-10 font-medium`}
              />
              <StringListEditor
                control={control}
                name={`skills.${index}.keywords`}
                label="Skills"
                addLabel="Add skill"
                placeholder="e.g. TypeScript"
                emptyHint="Add the individual skills for this category."
              />
            </div>
          ))}
        </div>
      </CollapsibleSection>
    </form>
  );
}
