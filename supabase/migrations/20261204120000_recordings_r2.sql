-- 录音改存 Cloudflare R2（Enos 2026-12-04：免费额度更大）。
-- 私有空间 + 限时签名地址，由数据库核对身份后签发；钥匙只在 Supabase Vault（名称 r2_recordings），网页与仓库里都没有。
-- 没配置钥匙时 recording_url 返回 null，网页继续用原来的 Supabase 存储，所以可以先上线后接通。

alter table public.class_recordings add column store text not null default 'supabase' check (store in ('supabase','r2'));

-- AWS SigV4 查询串签名（R2 兼容 S3）。p_uri 只含字母数字与 . - / ，无需再编码。
create function amas_private.s3_presign(p_method text,p_host text,p_uri text,p_region text,p_key text,p_secret text,p_ttl integer,p_at timestamptz)
 returns text language plpgsql immutable set search_path='' as $$
declare d text:=to_char(p_at at time zone 'UTC','YYYYMMDD'); ts text:=to_char(p_at at time zone 'UTC','YYYYMMDD"T"HH24MISS"Z"');
 scope text:=d||'/'||p_region||'/s3/aws4_request'; qs text; k bytea; sts text;
 u constant name:='utf8';
begin
 qs:='X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential='||replace(p_key||'/'||scope,'/','%2F')||'&X-Amz-Date='||ts||'&X-Amz-Expires='||p_ttl||'&X-Amz-SignedHeaders=host';
 sts:='AWS4-HMAC-SHA256'||E'\n'||ts||E'\n'||scope||E'\n'||encode(extensions.digest(convert_to(
  p_method||E'\n'||p_uri||E'\n'||qs||E'\nhost:'||p_host||E'\n\nhost\nUNSIGNED-PAYLOAD',u),'sha256'),'hex');
 k:=extensions.hmac(convert_to(d,u),convert_to('AWS4'||p_secret,u),'sha256');
 k:=extensions.hmac(convert_to(p_region,u),k,'sha256');
 k:=extensions.hmac(convert_to('s3',u),k,'sha256');
 k:=extensions.hmac(convert_to('aws4_request',u),k,'sha256');
 return 'https://'||p_host||p_uri||'?'||qs||'&X-Amz-Signature='||encode(extensions.hmac(convert_to(sts,u),k,'sha256'),'hex');
end $$;
revoke all on function amas_private.s3_presign(text,text,text,text,text,text,integer,timestamptz) from public,anon,authenticated;

create function public.recording_url(p_path text,p_op text default 'GET') returns text
 language plpgsql stable security definer set search_path='' as $$
declare c jsonb; adm boolean:=coalesce(public.is_admin_any(auth.uid()) and public.request_is_aal2(),false);
begin
 if p_path is null or p_path !~ '^[0-9a-f-]{36}\.[a-z0-9]{2,4}$' or p_op is null or p_op not in ('GET','PUT','DELETE') then
  raise exception using errcode='22023',message='validation_failed'; end if;
 if not adm and not (p_op='GET' and public.can_hear_recording(p_path)) then
  raise exception using errcode='42501',message='forbidden'; end if;
 -- 旧文件仍在 Supabase：由网页走原来的路径
 if exists(select 1 from public.class_recordings where path=p_path and store='supabase') then return null; end if;
 select decrypted_secret::jsonb into c from vault.decrypted_secrets where name='r2_recordings';
 if c is null then return null; end if;
 return amas_private.s3_presign(p_op,c->>'host','/'||(c->>'bucket')||'/'||p_path,'auto',c->>'key',c->>'secret',case p_op when 'GET' then 14400 when 'PUT' then 7200 else 300 end,now());
end $$;
revoke all on function public.recording_url(text,text) from public,anon;
grant execute on function public.recording_url(text,text) to authenticated;
