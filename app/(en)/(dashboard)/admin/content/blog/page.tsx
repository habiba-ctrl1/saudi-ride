import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { FileText, Plus, Eye, EyeOff, Edit } from "lucide-react";
import { DeletePostButton } from "./DeletePostButton";

export const metadata: Metadata = {
  title: "Blog CMS | Admin Dashboard",
};

export const dynamic = 'force-dynamic';

export default async function AdminBlogCMSPage() {
  const posts = await prisma.blogPost.findMany({
    orderBy: { createdAt: 'desc' }
  });

  return (
    <div className="space-y-8">
      {/* ─── HEADER ───────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Blog CMS</h1>
          <p className="text-slate-600 mt-1 text-sm">{posts.length} articles in total.</p>
        </div>
        <Link 
          href="/admin/content/blog/new"
          className="inline-flex items-center gap-2 bg-emerald-600 text-slate-900 font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg hover:bg-emerald-700 transition-colors w-fit"
        >
          <Plus className="h-4 w-4" /> New Article
        </Link>
      </div>

      {/* ─── POSTS TABLE ──────────────────────────────────────────── */}
      <div className="bg-white border border-emerald-200 rounded-2xl overflow-hidden">
        {posts.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="h-12 w-12 text-slate-500 mx-auto mb-4" />
            <h3 className="font-heading text-xl font-bold text-slate-900 mb-2">No Articles Yet</h3>
            <p className="text-sm text-slate-600">Create your first blog post to start building SEO content.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white border-b border-emerald-200 text-[0.65rem] uppercase tracking-widest text-slate-500">
                  <th className="p-4 font-bold">Title</th>
                  <th className="p-4 font-bold">Category</th>
                  <th className="p-4 font-bold">Author</th>
                  <th className="p-4 font-bold">Status</th>
                  <th className="p-4 font-bold">Created</th>
                  <th className="p-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {posts.map((post) => (
                  <tr key={post.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <div className="max-w-[300px]">
                        <p className="font-medium text-sm text-slate-900 truncate">{post.title}</p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">/{post.slug}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="inline-flex items-center px-2 py-1 rounded text-[0.55rem] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {post.category}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-slate-600">{post.author}</td>
                    <td className="p-4">
                      {post.published ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[0.55rem] font-bold uppercase tracking-wider bg-green-500/10 text-green-500 border border-green-500/20">
                          <Eye className="h-3 w-3" /> Published
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[0.55rem] font-bold uppercase tracking-wider bg-yellow-500/10 text-yellow-500 border border-yellow-500/20">
                          <EyeOff className="h-3 w-3" /> Draft
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-sm text-slate-600">
                      {new Date(post.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/content/blog/${post.id}/edit`}
                          className="p-2 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition-colors"
                        >
                          <Edit className="h-4 w-4" />
                        </Link>
                        <DeletePostButton id={post.id} title={post.title} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
