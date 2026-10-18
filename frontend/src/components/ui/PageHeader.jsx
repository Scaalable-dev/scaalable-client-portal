export default function PageHeader({ eyebrow, title, subtitle, actions }) {
  return <div className="page-header"><div><div className="section-eyebrow"><i/>{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{actions && <div className="page-header-actions">{actions}</div>}</div>
}
