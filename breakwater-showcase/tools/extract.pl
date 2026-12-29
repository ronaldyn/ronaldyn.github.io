#!/usr/bin/env perl
# Reduces IH2VOF text output to small binary arrays for the web page.
# usage: perl extract.pl <case_dir> <out_dir> <surf|u|p>
#
# Every output frame has the same byte size (CRLF files): a 26-byte time line,
# then 1001 rows (x) of 101 values (y), 15 characters each. So we can seek.
# Index 0 is a ghost cell in both directions: cell i spans (i-1)*dx .. i*dx.
use strict; use warnings;
my ($case,$out,$what)=@ARGV;
my ($ROW,$HEAD,$NX)=(1517,26,1001);
my $FRAME=$HEAD+$NX*$ROW;
my %src=(surf=>'filesVof/t001.txt',u=>'filesU/u001.txt',p=>'filesPressure/p001.txt');
open my $f,'<:raw',"$case/$src{$what}" or die $!;
die "unexpected file layout" if (-s $f) % $FRAME;
open my $o,'>:raw',"$out/$what.bin" or die $!;
my ($k0,$k1,$i0,$i1)= $what eq 'surf' ? (0,450,1,1000) : (250,380,901,985);
my @t; my ($t,$d);
for my $k ($k0..$k1){
  seek $f,$k*$FRAME,0; read $f,$t,$HEAD; push @t,sprintf('%.3f',$t);
  seek $f,$k*$FRAME+$HEAD+$i0*$ROW,0; read $f,$d,($i1-$i0+1)*$ROW;
  my $buf='';
  for my $c (0..$i1-$i0){
    my @v=unpack '(A15)51',substr($d,$c*$ROW,765);
    if($what eq 'surf'){           # water surface height, 0.1 mm units, 0 = dry
      my $top=0; for(1..49){ $top=$_ if $v[$_]>0.5 }
      my $h=$top ? ($top-1+$v[$top]+$v[$top+1])*0.01 : 0;
      $buf.=pack 'v',int($h*10000+.5);
    } else {                       # 8 bit: u -1..1 m/s, p 0..4 kPa
      for(1..45){ my $q=$what eq 'u'?($v[$_]+1)*127.5:$v[$_]*63.75;
        $buf.=pack 'C',$q<0?0:$q>255?255:int($q+.5) }
    }
  }
  print $o $buf;
}
if($what eq 'surf'){ open my $j,'>',"$out/times.txt"; print $j join(',',@t) }
