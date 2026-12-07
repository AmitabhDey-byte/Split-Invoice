import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Check,
  Clock3,
  Film,
  FolderOpen,
  LayoutGrid,
  Link2,
  LockKeyhole,
  LogOut,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Wallet,
} from 'lucide-react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import AppHeader from '../../components/AppHeader';
import { Amount, Notice, Receipt, SplitRows, Status } from '../../components/Primitives';
import { ErrorScreen, Loading } from '../../components/Screen';
import { date, sum } from '../../lib/format';
import { request } from '../../lib/http';
import { checkoutPath, projectPath } from '../../lib/paths';
import { useSession } from '../auth/Session';
import { EditSplit, NewProject, Share } from './Dialogs';

const sections = [
  ['plan', 'Payment plan', Wallet],
  ['activity', 'Activity', Activity],
  ['receipts', 'Receipts', ReceiptText],
];

function Dashboard({ rows, create }) {
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLocaleLowerCase();
  const shown = rows.filter((row) => `${row.title} ${row.client}`.toLocaleLowerCase().includes(query));
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Workspace</div>
          <h1>Projects</h1>
          <p>Manage splits, approvals, and receipts across your client work.</p>
        </div>
        <button className="button primary" onClick={create}>
          <Plus size={17} /> New project
        </button>
      </div>
      <div className="summary-block">
        <div>
          <span>Project value</span>
          <Amount value={sum(rows.map((row) => row.total))} />
        </div>
        <div>
          <span>Settled</span>
          <Amount value={sum(rows.map((row) => row.settled))} />
        </div>
        <div>
          <span>Projects</span>
          <strong>{rows.length}</strong>
        </div>
      </div>
      <div className="dashboard-toolbar">
        <h2>All projects</h2>
        <label className="search-control">
          <Search size={17} />
          <input
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Search projects"
            aria-label="Search projects"
          />
        </label>
      </div>
      {shown.length ? (
        <div className="project-grid">
          {shown.map((row) => (
            <Link to={projectPath(row.id)} className="panel project-card" key={row.id}>
              <div className="project-card-top">
                <span className="project-mark">
                  <Film size={20} />
                </span>
                <ArrowUpRight size={20} />
              </div>
              <div className="eyebrow">{row.client}</div>
              <h3>{row.title}</h3>
              <p>{row.description}</p>
              <div className="project-card-bottom">
                <Amount value={row.total} />
                <span>
                  {row.paid} / {row.count} milestones paid
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <section className="panel empty-state">
          <FolderOpen size={27} />
          <h2>{query ? 'No matching projects' : 'Create your first payment plan'}</h2>
          <p>
            {query
              ? 'Try a different client or project name.'
              : 'Add the collaborators and amounts for your first milestone.'}
          </p>
          {!query && (
            <button className="button primary" onClick={create}>
              New project
            </button>
          )}
        </section>
      )}
    </>
  );
}

function ProjectTimeline({ project }) {
  return (
    <section className="panel activity" aria-label="Activity">
      <h2>Project activity</h2>
      {project.activity.map((entry) => (
        <div key={entry.id}>
          <span className="activity-icon">
            {entry.kind === 'approved' || entry.kind === 'paid' ? (
              <Check size={17} />
            ) : (
              <Activity size={17} />
            )}
          </span>
          <strong>{entry.label}</strong>
          <small>{date(entry.at)}</small>
        </div>
      ))}
    </section>
  );
}

function ProjectReceipts({ paid }) {
  return (
    <section className="panel receipts" aria-label="Receipts">
      <h2>Milestone receipts</h2>
      {paid.length ? (
        paid.map((row) => (
          <article key={row.id}>
            <div>
              <h3>{row.title}</h3>
              <Amount value={row.total} />
            </div>
            <Receipt receipt={row.receipt} />
          </article>
        ))
      ) : (
        <p>Receipts appear here after a milestone settles.</p>
      )}
    </section>
  );
}

function ProjectView({ project, update, create }) {
  const [selected, setSelected] = useState(project.milestones[0].id);
  const [active, setActive] = useState('plan');
  const [dialog, setDialog] = useState('');
  const close = () => setDialog('');
  const milestone = project.milestones.find((row) => row.id === selected) || project.milestones[0];
  const paid = project.milestones.filter((row) => row.receipt);
  const expired = Date.parse(milestone.linksExpireAt) <= Date.now();
  const endpoint = `/projects/${project.id}/milestones/${milestone.id}`;

  async function changeSplit(amounts) {
    update(await request(endpoint, { method: 'PATCH', body: { version: milestone.version, amounts } }));
    close();
  }

  async function replaceLinks() {
    update(await request(`${endpoint}/rotate-links`, { method: 'POST' }));
  }

  return (
    <>
      <div className="page-heading">
        <div className="project-heading">
          <div className="project-mark">
            <Film size={22} />
          </div>
          <div>
            <div className="eyebrow">{project.client}</div>
            <h1>{project.title}</h1>
          </div>
        </div>
        <button className="button secondary" onClick={create}>
          <Plus size={17} /> New project
        </button>
      </div>
      <p className="project-caption">{project.description}</p>
      <div className="summary-block">
        <div>
          <span>Project total</span>
          <Amount value={sum(project.milestones.map((row) => row.total))} />
        </div>
        <div>
          <span>Settled</span>
          <Amount value={sum(paid.map((row) => row.total))} />
        </div>
        <div>
          <span>Milestones paid</span>
          <strong>
            {paid.length} / {project.milestones.length}
          </strong>
        </div>
      </div>
      <div className="tabs" aria-label="Project sections">
        {sections.map(([key, label, Icon]) => (
          <button
            key={key}
            className={active === key ? 'active' : ''}
            aria-pressed={active === key}
            onClick={() => setActive(key)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>
      {active === 'activity' && <ProjectTimeline project={project} />}
      {active === 'receipts' && <ProjectReceipts paid={paid} />}
      {active === 'plan' && (
        <div className="workspace-grid">
          <div className="plan">
            <section className="panel milestones">
              <h2>Milestones</h2>
              {project.milestones.map((row) => (
                <button
                  key={row.id}
                  className={row.id === selected ? 'selected' : ''}
                  aria-pressed={row.id === selected}
                  onClick={() => setSelected(row.id)}
                >
                  <span className="milestone-icon">
                    {row.receipt ? <Check size={19} /> : <Clock3 size={19} />}
                  </span>
                  <span>
                    <strong>{row.title}</strong>
                    <small>{row.note}</small>
                  </span>
                  <Status state={row.status} />
                  <Amount value={row.total} unit={false} />
                </button>
              ))}
            </section>
            <section className="panel split">
              <header>
                <div>
                  <h2>{milestone.title} split</h2>
                  <p>
                    Revision {milestone.version} · Due {date(milestone.due)}
                  </p>
                </div>
                <button
                  className="button secondary"
                  disabled={Boolean(milestone.receipt) || milestone.status === 'processing'}
                  onClick={() => setDialog('edit')}
                >
                  <Pencil size={15} /> Edit split
                </button>
              </header>
              <SplitRows members={project.members} milestone={milestone} reviewLinks={!expired} />
            </section>
          </div>
          <aside className="panel checkout-card">
            <div className="checkout-icon">
              <Wallet size={21} />
            </div>
            <h2>Client checkout</h2>
            <Amount value={milestone.total} />
            <p>
              {milestone.approvals.length} of {project.members.length} collaborators approved
            </p>
            <div className="approval-progress" aria-hidden="true">
              {project.members.map((member, index) => (
                <span key={member.id} className={milestone.approvals.length > index ? 'filled' : ''} />
              ))}
            </div>
            {milestone.receipt ? (
              <Receipt receipt={milestone.receipt} />
            ) : expired || milestone.status === 'review' ? (
              <p className="lock-note">
                <LockKeyhole size={16} />{' '}
                {expired
                  ? 'These links have expired. Replace them from Share links.'
                  : 'Checkout opens after all approvals.'}
              </p>
            ) : (
              <Link className="button primary full" to={checkoutPath(milestone.checkout)}>
                {milestone.status === 'processing' ? 'Check payment' : 'Open checkout'}
              </Link>
            )}
            <button className="button secondary full" onClick={() => setDialog('share')}>
              <Link2 size={17} /> Share links
            </button>
          </aside>
        </div>
      )}
      {dialog === 'edit' && (
        <EditSplit project={project} milestone={milestone} close={close} save={changeSplit} />
      )}
      {dialog === 'share' && (
        <Share project={project} milestone={milestone} close={close} replace={replaceLinks} />
      )}
    </>
  );
}

export default function Workspace() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { session, load, signOut } = useSession();
  const [rows, setRows] = useState(null);
  const [project, setProject] = useState(null);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const refresh = useCallback(
    async (signal) => {
      try {
        const [list, detail] = await Promise.all([
          request('/projects', { signal }),
          projectId ? request(`/projects/${projectId}`, { signal }) : null,
        ]);
        if (signal?.aborted) return;
        setRows(list);
        setProject(detail);
        setError(null);
      } catch (failure) {
        if (failure.name !== 'AbortError') setError(failure);
      }
    },
    [projectId],
  );
  useEffect(() => {
    const controller = new AbortController();
    function update() {
      refresh(controller.signal);
    }
    update();
    window.addEventListener('focus', update);
    return () => {
      controller.abort();
      window.removeEventListener('focus', update);
    };
  }, [refresh]);

  async function create(body) {
    const next = await request('/projects', { method: 'POST', body });
    setCreating(false);
    navigate(projectPath(next.id));
  }

  async function leave() {
    try {
      await signOut();
      navigate('/');
    } catch (failure) {
      setError(failure);
    }
  }

  if (error?.status === 404)
    return (
      <ErrorScreen
        code="404"
        title="Project unavailable"
        text="The project may belong to another workspace."
        home="/workspace"
      />
    );
  if (error?.status === 401)
    return (
      <ErrorScreen title="Your session expired" text="Sign in again to open this workspace." retry={load} />
    );
  if (error && !rows)
    return (
      <ErrorScreen
        title="Workspace unavailable"
        text={error.message}
        requestId={error.requestId}
        retry={() => refresh()}
      />
    );
  return (
    <div className="workspace">
      <AppHeader showNetwork>
        <button className="button secondary" onClick={leave}>
          <LogOut size={16} /> Sign out
        </button>
      </AppHeader>
      <div className="workspace-layout">
        <aside className="sidebar">
          <div className="sidebar-head">
            <h2>{session.account.name}</h2>
          </div>
          <nav aria-label="Workspace navigation">
            <NavLink to="/workspace" end>
              <LayoutGrid size={17} /> All projects
            </NavLink>
            <div className="side-label">
              Projects{' '}
              <button className="icon-button" onClick={() => setCreating(true)} aria-label="Add project">
                <Plus size={16} />
              </button>
            </div>
            {rows?.map((row) => (
              <NavLink to={projectPath(row.id)} key={row.id}>
                <FolderOpen size={17} />
                {row.title}
              </NavLink>
            ))}
          </nav>
          <div className="local-note">
            <LockKeyhole size={15} /> {session.account.demo ? 'Demo workspace' : 'Private workspace'}
          </div>
        </aside>
        <main className="app-content">
          {error && <Notice>{error.message}</Notice>}
          {!rows || (projectId && project?.id !== projectId) ? (
            <Loading label="Loading projects" inline />
          ) : projectId ? (
            <ProjectView
              key={project.id}
              project={project}
              create={() => setCreating(true)}
              update={setProject}
            />
          ) : (
            <Dashboard rows={rows} create={() => setCreating(true)} />
          )}
        </main>
      </div>
      {creating && <NewProject close={() => setCreating(false)} save={create} />}
    </div>
  );
}
